"""Modelos Pydantic: contrato de la API y del LLM."""
from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


# ---------- Lo que esperamos que devuelva el LLM ----------
class LLMLineItem(BaseModel):
    description: str = ""
    quantity: float = 0.0
    unit_price: float = 0.0
    line_total: float = 0.0


class LLMExtraction(BaseModel):
    """Esquema de extraccion estructurada que pedimos al modelo."""

    vendor: str | None = None
    date: str | None = None
    total: float | None = None
    currency: str | None = None
    line_items: list[LLMLineItem] = Field(default_factory=list)


# ---------- Respuestas de la API ----------
class LineItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    description: str
    quantity: float
    unit_price: float
    line_total: float
    matched_catalog_id: int | None = None
    match_score: float | None = None
    is_anomaly: bool
    anomaly_reason: str | None = None


class DocumentListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    filename: str
    status: str
    uploaded_at: datetime
    vendor_name: str | None = None
    document_date: str | None = None
    total_amount: float | None = None
    currency: str | None = None
    anomaly_count: int


class AuditEntry(BaseModel):
    stage: str
    message: str
    level: str
    timestamp: datetime


class DocumentDetail(DocumentListItem):
    error: str | None = None
    line_items: list[LineItemOut] = Field(default_factory=list)
    audit_log: list[AuditEntry] = Field(default_factory=list)
    extracted_text: str | None = None
    llm_raw_response: dict | None = None


class CatalogItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_name: str
    standard_price: float
    min_price: float | None = None
    max_price: float | None = None
    is_archived: bool = False


class CatalogCreate(BaseModel):
    product_name: str = Field(min_length=1, max_length=255)
    standard_price: float = Field(ge=0)
    min_price: float | None = Field(default=None, ge=0)
    max_price: float | None = Field(default=None, ge=0)


class CatalogUpdate(BaseModel):
    """Todos opcionales: solo se actualizan los campos enviados."""

    product_name: str | None = Field(default=None, min_length=1, max_length=255)
    standard_price: float | None = Field(default=None, ge=0)
    min_price: float | None = Field(default=None, ge=0)
    max_price: float | None = Field(default=None, ge=0)
    is_archived: bool | None = None


# ---------- Importacion / deduplicacion con IA ----------
class AiParseRequest(BaseModel):
    text: str = Field(min_length=1)


class ParsedCatalogItem(BaseModel):
    product_name: str
    standard_price: float = 0.0
    min_price: float | None = None
    max_price: float | None = None


class AiParseResponse(BaseModel):
    items: list[ParsedCatalogItem] = Field(default_factory=list)


class BulkCatalogRequest(BaseModel):
    items: list[CatalogCreate] = Field(default_factory=list)


class DuplicateGroup(BaseModel):
    canonical_name: str
    catalog_ids: list[int] = Field(default_factory=list)
    reason: str = ""


class AiDedupeResponse(BaseModel):
    groups: list[DuplicateGroup] = Field(default_factory=list)


class Metrics(BaseModel):
    total_documents: int
    total_value: float
    total_anomalies: int
    documents_done: int
    documents_processing: int
    spend_by_vendor: list[dict]
    anomalies_by_document: list[dict]


class UploadResponse(BaseModel):
    id: int
    filename: str
    status: str
