"""DocSense API — FastAPI: rutas REST + WebSocket en vivo."""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import (
    BackgroundTasks,
    FastAPI,
    File,
    HTTPException,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
)
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select

import db_mongo
import llm
from config import get_settings
from db_sql import Catalog, Document, LineItem, SessionLocal, init_db
from pipeline import process_document
from schemas import (
    AiDedupeResponse,
    AiParseRequest,
    AiParseResponse,
    AuditEntry,
    BulkCatalogRequest,
    CatalogCreate,
    CatalogItem,
    CatalogUpdate,
    DocumentDetail,
    DocumentListItem,
    LineItemOut,
    Metrics,
    UploadResponse,
)
from ws import manager

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


app = FastAPI(title="DocSense API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> dict:
    mongo_ok = False
    try:
        mongo_ok = await db_mongo.ping()
    except Exception:
        mongo_ok = False
    return {"status": "ok", "mongo": mongo_ok}


@app.post("/api/documents", response_model=UploadResponse)
async def upload_document(
    background: BackgroundTasks, file: UploadFile = File(...)
) -> UploadResponse:
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")

    pdf_bytes = await file.read()
    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="The file is empty.")

    async with SessionLocal() as session:
        doc = Document(filename=file.filename, status="processing")
        session.add(doc)
        await session.commit()
        await session.refresh(doc)
        doc_id = doc.id

    # El pipeline corre en background; el cliente sigue el progreso por WS.
    background.add_task(process_document, doc_id, file.filename, pdf_bytes)

    return UploadResponse(id=doc_id, filename=file.filename, status="processing")


@app.get("/api/documents", response_model=list[DocumentListItem])
async def list_documents() -> list[DocumentListItem]:
    async with SessionLocal() as session:
        rows = (
            await session.execute(
                select(Document).order_by(Document.uploaded_at.desc())
            )
        ).scalars().all()
        return [DocumentListItem.model_validate(r) for r in rows]


@app.get("/api/documents/{document_id}", response_model=DocumentDetail)
async def get_document(document_id: int) -> DocumentDetail:
    async with SessionLocal() as session:
        doc = await session.get(Document, document_id)
        if doc is None:
            raise HTTPException(status_code=404, detail="Document not found.")
        line_items = [LineItemOut.model_validate(li) for li in doc.line_items]
        base = DocumentListItem.model_validate(doc)
        error = doc.error

    raw = await db_mongo.get_raw_document(document_id) or {}
    audit_rows = await db_mongo.get_audit_log(document_id)
    audit = [AuditEntry(**a) for a in audit_rows]

    return DocumentDetail(
        **base.model_dump(),
        error=error,
        line_items=line_items,
        audit_log=audit,
        extracted_text=raw.get("extracted_text"),
        llm_raw_response=raw.get("llm_raw_response"),
    )


@app.get("/api/catalog", response_model=list[CatalogItem])
async def get_catalog(include_archived: bool = False) -> list[CatalogItem]:
    async with SessionLocal() as session:
        stmt = select(Catalog).order_by(Catalog.product_name)
        if not include_archived:
            stmt = stmt.where(Catalog.is_archived.is_(False))
        rows = (await session.execute(stmt)).scalars().all()
        return [CatalogItem.model_validate(r) for r in rows]


def _validate_range(min_price: float | None, max_price: float | None) -> None:
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(
            status_code=400, detail="min_price cannot be greater than max_price."
        )


@app.post("/api/catalog", response_model=CatalogItem, status_code=201)
async def create_catalog_item(payload: CatalogCreate) -> CatalogItem:
    _validate_range(payload.min_price, payload.max_price)
    async with SessionLocal() as session:
        item = Catalog(
            product_name=payload.product_name,
            standard_price=payload.standard_price,
            min_price=payload.min_price,
            max_price=payload.max_price,
        )
        session.add(item)
        await session.commit()
        await session.refresh(item)
        return CatalogItem.model_validate(item)


@app.put("/api/catalog/{item_id}", response_model=CatalogItem)
async def update_catalog_item(item_id: int, payload: CatalogUpdate) -> CatalogItem:
    async with SessionLocal() as session:
        item = await session.get(Catalog, item_id)
        if item is None:
            raise HTTPException(status_code=404, detail="Product not found.")

        data = payload.model_dump(exclude_unset=True)
        for field, value in data.items():
            setattr(item, field, value)

        _validate_range(item.min_price, item.max_price)
        await session.commit()
        await session.refresh(item)
        return CatalogItem.model_validate(item)


@app.post("/api/catalog/{item_id}/archive", response_model=CatalogItem)
async def toggle_archive(item_id: int) -> CatalogItem:
    async with SessionLocal() as session:
        item = await session.get(Catalog, item_id)
        if item is None:
            raise HTTPException(status_code=404, detail="Product not found.")
        item.is_archived = not item.is_archived
        await session.commit()
        await session.refresh(item)
        return CatalogItem.model_validate(item)


@app.delete("/api/catalog/{item_id}", status_code=204)
async def delete_catalog_item(item_id: int) -> None:
    async with SessionLocal() as session:
        item = await session.get(Catalog, item_id)
        if item is None:
            raise HTTPException(status_code=404, detail="Product not found.")
        await session.delete(item)
        await session.commit()


@app.post("/api/catalog/ai-parse", response_model=AiParseResponse)
async def ai_parse_catalog(payload: AiParseRequest) -> AiParseResponse:
    """Convierte texto libre en items de catalogo (preview, no inserta)."""
    try:
        return await llm.parse_catalog_text(payload.text)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"AI error: {exc}") from exc


@app.post("/api/catalog/bulk", response_model=list[CatalogItem], status_code=201)
async def bulk_create_catalog(payload: BulkCatalogRequest) -> list[CatalogItem]:
    created: list[Catalog] = []
    async with SessionLocal() as session:
        for it in payload.items:
            _validate_range(it.min_price, it.max_price)
            item = Catalog(
                product_name=it.product_name,
                standard_price=it.standard_price,
                min_price=it.min_price,
                max_price=it.max_price,
            )
            session.add(item)
            created.append(item)
        await session.commit()
        for item in created:
            await session.refresh(item)
        return [CatalogItem.model_validate(i) for i in created]


@app.post("/api/catalog/ai-dedupe", response_model=AiDedupeResponse)
async def ai_dedupe_catalog() -> AiDedupeResponse:
    """Detecta posibles productos duplicados en el catalogo activo."""
    async with SessionLocal() as session:
        rows = (
            await session.execute(
                select(Catalog).where(Catalog.is_archived.is_(False))
            )
        ).scalars().all()
        products = [{"id": r.id, "name": r.product_name} for r in rows]

    if len(products) < 2:
        return AiDedupeResponse(groups=[])

    try:
        return await llm.find_duplicates(products)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"AI error: {exc}") from exc


@app.get("/api/metrics", response_model=Metrics)
async def get_metrics() -> Metrics:
    async with SessionLocal() as session:
        total_documents = (
            await session.execute(select(func.count(Document.id)))
        ).scalar_one()
        total_value = (
            await session.execute(select(func.coalesce(func.sum(Document.total_amount), 0.0)))
        ).scalar_one()
        total_anomalies = (
            await session.execute(select(func.coalesce(func.sum(Document.anomaly_count), 0)))
        ).scalar_one()
        documents_done = (
            await session.execute(
                select(func.count(Document.id)).where(Document.status == "done")
            )
        ).scalar_one()
        documents_processing = (
            await session.execute(
                select(func.count(Document.id)).where(Document.status == "processing")
            )
        ).scalar_one()

        vendor_rows = (
            await session.execute(
                select(
                    func.coalesce(Document.vendor_name, "Desconocido"),
                    func.coalesce(func.sum(Document.total_amount), 0.0),
                )
                .group_by(Document.vendor_name)
                .order_by(func.sum(Document.total_amount).desc())
            )
        ).all()
        spend_by_vendor = [
            {"vendor": v, "total": round(float(t), 2)} for v, t in vendor_rows
        ]

        anomaly_rows = (
            await session.execute(
                select(Document.filename, Document.anomaly_count)
                .where(Document.anomaly_count > 0)
                .order_by(Document.anomaly_count.desc())
                .limit(10)
            )
        ).all()
        anomalies_by_document = [
            {"document": f, "anomalies": int(c)} for f, c in anomaly_rows
        ]

    return Metrics(
        total_documents=int(total_documents),
        total_value=round(float(total_value), 2),
        total_anomalies=int(total_anomalies),
        documents_done=int(documents_done),
        documents_processing=int(documents_processing),
        spend_by_vendor=spend_by_vendor,
        anomalies_by_document=anomalies_by_document,
    )


@app.websocket("/ws/documents/{document_id}")
async def ws_document(websocket: WebSocket, document_id: int) -> None:
    await manager.connect(document_id, websocket)
    try:
        # Mantenemos viva la conexion; este endpoint solo empuja eventos.
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        await manager.disconnect(document_id, websocket)
    except Exception:
        await manager.disconnect(document_id, websocket)
