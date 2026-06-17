"""Extraccion estructurada con OpenAI (gpt-4o-mini).

Pedimos JSON estricto con el esquema LLMExtraction. Usamos response_format
json_object para forzar JSON valido y luego validamos con Pydantic.
"""
from __future__ import annotations

import json

from openai import AsyncOpenAI

from config import get_settings
from schemas import (
    AiDedupeResponse,
    AiParseResponse,
    LLMExtraction,
)

settings = get_settings()
_client = AsyncOpenAI(api_key=settings.openai_api_key)

SYSTEM_PROMPT = (
    "Sos un extractor de datos de facturas. Recibis el texto plano de una "
    "factura y devolves UNICAMENTE un objeto JSON con esta forma exacta:\n"
    "{\n"
    '  "vendor": string|null,        // nombre del proveedor/emisor\n'
    '  "date": string|null,          // fecha del documento (texto tal cual)\n'
    '  "total": number|null,         // total de la factura\n'
    '  "currency": string|null,      // codigo de moneda (USD, EUR, ARS...)\n'
    '  "line_items": [\n'
    '    { "description": string, "quantity": number, '
    '"unit_price": number, "line_total": number }\n'
    "  ]\n"
    "}\n"
    "Reglas: usa numeros (no strings) para quantity, unit_price, line_total y "
    "total. Si un dato no esta, usa null (o 0 en los numeros de las lineas). "
    "No inventes datos. No agregues texto fuera del JSON."
)


async def extract_invoice(text: str) -> tuple[LLMExtraction, dict]:
    """Llama al LLM y devuelve (extraccion_validada, json_crudo).

    El json_crudo se guarda en Mongo (forma variable, auditable).
    """
    # Limite defensivo de contexto: facturas son cortas, evitamos textos enormes.
    snippet = text[:12000]

    response = await _client.chat.completions.create(
        model=settings.openai_model,
        temperature=0,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": f"Texto de la factura:\n\n{snippet}"},
        ],
    )

    content = response.choices[0].message.content or "{}"
    raw = json.loads(content)
    extraction = LLMExtraction.model_validate(raw)
    return extraction, raw


# ---------------------------------------------------------------------------
# Importacion asistida por IA: texto libre -> items de catalogo estructurados
# ---------------------------------------------------------------------------
PARSE_PROMPT = (
    "Sos un asistente que estructura un catalogo de productos. Recibis una lista "
    "de texto libre (puede venir desordenada, con precios en cualquier formato) y "
    "devolves UNICAMENTE un JSON con esta forma:\n"
    '{ "items": [ { "product_name": string, "standard_price": number, '
    '"min_price": number|null, "max_price": number|null } ] }\n'
    "Reglas: extrae el nombre del producto y su precio de referencia como numero. "
    "Si el texto menciona un rango (ej. 'entre 100 y 130'), poné min_price y "
    "max_price; si no, dejalos null. Ignora lineas que no sean productos. "
    "No inventes productos ni precios. Solo el JSON."
)


async def parse_catalog_text(text: str) -> AiParseResponse:
    """Convierte una lista de texto libre en items de catalogo (preview)."""
    response = await _client.chat.completions.create(
        model=settings.openai_model,
        temperature=0,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": PARSE_PROMPT},
            {"role": "user", "content": text[:8000]},
        ],
    )
    raw = json.loads(response.choices[0].message.content or "{}")
    return AiParseResponse.model_validate(raw)


# ---------------------------------------------------------------------------
# Deduplicacion asistida por IA: detecta productos que son el mismo
# ---------------------------------------------------------------------------
DEDUPE_PROMPT = (
    "Sos un asistente que detecta productos duplicados en un catalogo. Recibis una "
    "lista de productos con su id y nombre, y devolves UNICAMENTE un JSON:\n"
    '{ "groups": [ { "canonical_name": string, "catalog_ids": [int, ...], '
    '"reason": string } ] }\n'
    "Cada grupo junta IDs que se refieren al MISMO producto (ej. 'SSD Samsung 1TB' "
    "y 'Disco Samsung 1 TB NVMe'). Solo incluí grupos con 2 o mas IDs. Si no hay "
    "duplicados, devolvé groups vacio. canonical_name = el mejor nombre del grupo. "
    "Solo el JSON."
)


async def find_duplicates(products: list[dict]) -> AiDedupeResponse:
    """products = [{'id': int, 'name': str}, ...]. Devuelve grupos de duplicados."""
    listing = "\n".join(f"{p['id']}: {p['name']}" for p in products)
    response = await _client.chat.completions.create(
        model=settings.openai_model,
        temperature=0,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": DEDUPE_PROMPT},
            {"role": "user", "content": f"Productos:\n{listing}"},
        ],
    )
    raw = json.loads(response.choices[0].message.content or "{}")
    return AiDedupeResponse.model_validate(raw)
