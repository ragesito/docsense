"""MongoDB (Atlas) — cliente async (motor) + helpers.

Mongo guarda lo crudo y no estructurado:
  - raw_documents: el JSON crudo del LLM (forma variable, no lo forzamos a columnas)
  - audit_log: log append-only del pipeline (caso clasico de document store)
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from motor.motor_asyncio import AsyncIOMotorClient

from config import get_settings

settings = get_settings()

client: AsyncIOMotorClient = AsyncIOMotorClient(settings.mongo_url)
db = client[settings.mongo_db_name]

raw_documents = db["raw_documents"]
audit_log = db["audit_log"]


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


async def save_raw_document(
    document_id: int,
    original_filename: str,
    extracted_text: str = "",
    llm_raw_response: Any | None = None,
) -> None:
    """Upsert del payload crudo asociado a un documento."""
    await raw_documents.update_one(
        {"document_id": document_id},
        {
            "$set": {
                "document_id": document_id,
                "original_filename": original_filename,
                "extracted_text": extracted_text,
                "llm_raw_response": llm_raw_response,
                "uploaded_at": _utcnow(),
            }
        },
        upsert=True,
    )


async def update_raw_text(document_id: int, extracted_text: str) -> None:
    await raw_documents.update_one(
        {"document_id": document_id},
        {"$set": {"extracted_text": extracted_text}},
    )


async def update_raw_llm(document_id: int, llm_raw_response: Any) -> None:
    await raw_documents.update_one(
        {"document_id": document_id},
        {"$set": {"llm_raw_response": llm_raw_response}},
    )


async def get_raw_document(document_id: int) -> dict | None:
    return await raw_documents.find_one(
        {"document_id": document_id}, {"_id": 0}
    )


async def add_audit(
    document_id: int, stage: str, message: str, level: str = "info"
) -> dict:
    """Agrega una entrada al log de auditoria (append-only) y la devuelve."""
    entry = {
        "document_id": document_id,
        "timestamp": _utcnow(),
        "stage": stage,
        "message": message,
        "level": level,
    }
    await audit_log.insert_one(dict(entry))  # copia: insert_one muta con _id
    return entry


async def get_audit_log(document_id: int) -> list[dict]:
    cursor = audit_log.find({"document_id": document_id}, {"_id": 0}).sort(
        "timestamp", 1
    )
    return await cursor.to_list(length=500)


async def ping() -> bool:
    """Verifica conectividad con Atlas."""
    await client.admin.command("ping")
    return True
