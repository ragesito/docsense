"""El pipeline de procesamiento: los 6 pasos que le pasan a un documento.

  1. uploaded     -> fila en documents (processing) + raw en Mongo
  2. extracting   -> pdfplumber: PDF -> texto
  3. analyzing    -> LLM: texto -> JSON estructurado
  4. validating   -> esquema + recalculo aritmetico
  5. reconciling  -> fuzzy match contra catalogo + anomalias
  6. done         -> escribe line_items, actualiza documents, loguea "done"

Cada paso emite un evento por WebSocket y una entrada al audit_log (Mongo).
"""
from __future__ import annotations

import io

import pdfplumber
from sqlalchemy import select

import db_mongo
from db_sql import Catalog, Document, LineItem, SessionLocal
from llm import extract_invoice
from matching import CatalogEntry, reconcile_line
from ws import manager

# Etapas declaradas (las 6 que ve el frontend en la barra de progreso).
STAGES = ["uploaded", "extracting", "analyzing", "validating", "reconciling", "done"]


async def _emit(
    document_id: int, stage: str, message: str, level: str = "info"
) -> None:
    """Loguea en Mongo (audit_log) y empuja por WebSocket."""
    await db_mongo.add_audit(document_id, stage, message, level)
    await manager.broadcast(
        document_id,
        {"document_id": document_id, "stage": stage, "message": message, "level": level},
    )


def _extract_text(pdf_bytes: bytes) -> str:
    """pdfplumber: extrae texto de todas las paginas."""
    parts: list[str] = []
    with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
        for page in pdf.pages:
            parts.append(page.extract_text() or "")
    return "\n".join(parts).strip()


async def _load_catalog() -> list[CatalogEntry]:
    async with SessionLocal() as session:
        # Solo productos activos (los archivados no se usan para reconciliar).
        rows = (
            await session.execute(
                select(Catalog).where(Catalog.is_archived.is_(False))
            )
        ).scalars().all()
        return [
            CatalogEntry(
                id=r.id,
                product_name=r.product_name,
                standard_price=r.standard_price,
                min_price=r.min_price,
                max_price=r.max_price,
            )
            for r in rows
        ]


async def process_document(document_id: int, filename: str, pdf_bytes: bytes) -> None:
    """Orquesta el pipeline completo para un documento ya creado en DB."""
    try:
        # 1) uploaded
        await db_mongo.save_raw_document(document_id, filename)
        await _emit(document_id, "uploaded", "Document received")

        # 2) extracting
        await _emit(document_id, "extracting", "Extracting text from PDF")
        text = _extract_text(pdf_bytes)
        await db_mongo.update_raw_text(document_id, text)
        if not text:
            raise ValueError("Could not extract text from the PDF (empty or scanned).")

        # 3) analyzing
        await _emit(document_id, "analyzing", "Analyzing with AI (gpt-4o-mini)")
        extraction, raw = await extract_invoice(text)
        await db_mongo.update_raw_llm(document_id, raw)

        # 4) validating
        await _emit(document_id, "validating", "Validating schema and arithmetic")
        items = extraction.line_items

        # 5) reconciling
        await _emit(document_id, "reconciling", "Reconciling against the catalog")
        catalog = await _load_catalog()

        reconciled = []
        anomaly_count = 0
        for it in items:
            result = reconcile_line(
                it.description, it.quantity, it.unit_price, it.line_total, catalog
            )
            if result.is_anomaly:
                anomaly_count += 1
            reconciled.append((it, result))

        # 6) done — persistimos en Postgres
        async with SessionLocal() as session:
            doc = await session.get(Document, document_id)
            if doc is None:
                return

            for it, result in reconciled:
                session.add(
                    LineItem(
                        document_id=document_id,
                        description=it.description,
                        quantity=it.quantity,
                        unit_price=it.unit_price,
                        line_total=it.line_total,
                        matched_catalog_id=result.matched_catalog_id,
                        match_score=result.match_score,
                        is_anomaly=result.is_anomaly,
                        anomaly_reason=result.anomaly_reason,
                    )
                )

            doc.vendor_name = extraction.vendor
            doc.document_date = extraction.date
            doc.total_amount = extraction.total
            doc.currency = extraction.currency
            doc.anomaly_count = anomaly_count
            doc.status = "done"
            await session.commit()

        msg = f"Done: {len(reconciled)} line(s), {anomaly_count} anomaly(ies)"
        await _emit(document_id, "done", msg, level="success")

    except Exception as exc:  # noqa: BLE001 — queremos capturar todo y reflejarlo
        await _mark_failed(document_id, str(exc))


async def _mark_failed(document_id: int, error: str) -> None:
    async with SessionLocal() as session:
        doc = await session.get(Document, document_id)
        if doc is not None:
            doc.status = "error"
            doc.error = error
            await session.commit()
    await _emit(document_id, "error", f"Error: {error}", level="error")
