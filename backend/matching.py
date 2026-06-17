"""Reconciliacion contra el catalogo + deteccion de anomalias.

Algoritmo (material para defender Big O):
  - Por cada linea, fuzzy match contra TODO el catalogo con token_sort_ratio.
  - Se queda con el de mayor score -> O(n * m) con n=lineas, m=tamano catalogo.
  - A escala se optimizaria con indexado/blocking (no comparar todo contra todo).

Anomalias (dos tipos):
  1. Aritmetica:   line_total != quantity * unit_price (con tolerancia).
  2. Desviacion de precio: |unit_price - catalog_price| / catalog_price > 20%.
"""
from __future__ import annotations

from dataclasses import dataclass

from rapidfuzz import fuzz, process

# Umbrales (centralizados para defenderlos / tunearlos)
MATCH_SCORE_THRESHOLD = 60.0     # debajo de esto consideramos "sin match confiable"
PRICE_DEVIATION_PCT = 0.20       # 20%
ARITHMETIC_TOLERANCE = 0.01      # tolerancia absoluta para redondeos


@dataclass
class CatalogEntry:
    id: int
    product_name: str
    standard_price: float
    min_price: float | None = None
    max_price: float | None = None


@dataclass
class MatchResult:
    matched_catalog_id: int | None
    match_score: float | None
    is_anomaly: bool
    anomaly_reason: str | None


def best_match(description: str, catalog: list[CatalogEntry]) -> tuple[CatalogEntry | None, float]:
    """Devuelve (mejor_entrada, score). score en [0, 100]."""
    if not description or not catalog:
        return None, 0.0

    names = [c.product_name for c in catalog]
    # process.extractOne hace el barrido O(m) con scorer token_sort_ratio.
    result = process.extractOne(description, names, scorer=fuzz.token_sort_ratio)
    if result is None:
        return None, 0.0

    _matched_name, score, idx = result
    return catalog[idx], float(score)


def detect_anomaly(
    quantity: float,
    unit_price: float,
    line_total: float,
    matched: CatalogEntry | None,
    score: float,
) -> tuple[bool, str | None]:
    """Aplica los dos chequeos de anomalia. Devuelve (es_anomalia, razon)."""
    reasons: list[str] = []

    # 1) Aritmetica
    expected = round(quantity * unit_price, 2)
    if abs(expected - line_total) > ARITHMETIC_TOLERANCE:
        reasons.append(
            f"Arithmetic error: {quantity} x {unit_price} = {expected}, "
            f"but the total is {line_total}"
        )

    # 2) Desviacion de precio (solo si hay match confiable)
    if matched and score >= MATCH_SCORE_THRESHOLD:
        has_range = matched.min_price is not None or matched.max_price is not None
        if has_range:
            # Rango explicito: anomalia si cae fuera de [min, max].
            if matched.min_price is not None and unit_price < matched.min_price:
                reasons.append(
                    f"Price below the range minimum: {unit_price} < "
                    f"{matched.min_price}"
                )
            if matched.max_price is not None and unit_price > matched.max_price:
                reasons.append(
                    f"Price above the range maximum: {unit_price} > "
                    f"{matched.max_price}"
                )
        elif matched.standard_price > 0:
            # Sin rango: tolerancia global alrededor del precio estandar.
            deviation = abs(unit_price - matched.standard_price) / matched.standard_price
            if deviation > PRICE_DEVIATION_PCT:
                direction = "above" if unit_price > matched.standard_price else "below"
                reasons.append(
                    f"Price {direction} the standard: {unit_price} vs "
                    f"{matched.standard_price} ({deviation * 100:.0f}% deviation)"
                )

    if reasons:
        return True, " | ".join(reasons)
    return False, None


def reconcile_line(
    description: str,
    quantity: float,
    unit_price: float,
    line_total: float,
    catalog: list[CatalogEntry],
) -> MatchResult:
    """Reconcilia una linea: match + anomalias."""
    matched, score = best_match(description, catalog)
    confident = matched if score >= MATCH_SCORE_THRESHOLD else None

    is_anomaly, reason = detect_anomaly(
        quantity, unit_price, line_total, matched, score
    )

    return MatchResult(
        matched_catalog_id=confident.id if confident else None,
        match_score=round(score, 1),
        is_anomaly=is_anomaly,
        anomaly_reason=reason,
    )
