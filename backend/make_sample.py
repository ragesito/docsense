"""Genera facturas PDF de muestra para probar el pipeline end-to-end.

Incluye anomalias intencionales para que la demo muestre las dos detecciones:
  - Una linea con error aritmetico (cantidad x unitario != total).
  - Una linea con precio muy por encima del estandar del catalogo.

Uso:  python make_sample.py     ->  crea samples/factura_demo.pdf
"""
from __future__ import annotations

import os

from fpdf import FPDF
from fpdf.enums import XPos, YPos

# Salto de linea con la API nueva de fpdf2 (reemplaza el deprecado ln=True).
NL = {"new_x": XPos.LMARGIN, "new_y": YPos.NEXT}

# (descripcion, cantidad, precio_unitario, total_linea)
# Nota: la 2da linea tiene error aritmetico (2 x 95 = 190, no 210).
#       la 4ta linea tiene precio inflado vs catalogo (SSD estandar ~120).
LINES = [
    ("Laptop Dell Latitude 5440", 1, 1250.00, 1250.00),
    ("Mouse inalambrico Logitech MX Master 3", 2, 95.00, 210.00),
    ("Monitor LG UltraWide 34''", 1, 480.00, 480.00),
    ("Disco SSD Samsung 1TB NVMe", 2, 210.00, 420.00),
    ("Cable HDMI 2.1 ultra alta velocidad", 3, 18.00, 54.00),
]


def build() -> str:
    os.makedirs("samples", exist_ok=True)
    out = os.path.join("samples", "factura_demo.pdf")

    total = sum(line[3] for line in LINES)

    pdf = FPDF()
    pdf.add_page()

    pdf.set_font("Helvetica", "B", 18)
    pdf.cell(0, 12, "FACTURA", **NL)

    pdf.set_font("Helvetica", "", 11)
    pdf.cell(0, 7, "Proveedor: TechSupply S.A.", **NL)
    pdf.cell(0, 7, "Fecha: 2026-06-10", **NL)
    pdf.cell(0, 7, "Moneda: USD", **NL)
    pdf.ln(4)

    # Encabezado de tabla
    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(95, 8, "Descripcion", border=1)
    pdf.cell(20, 8, "Cant.", border=1, align="R")
    pdf.cell(35, 8, "P. unit.", border=1, align="R")
    pdf.cell(35, 8, "Total", border=1, align="R", **NL)

    pdf.set_font("Helvetica", "", 10)
    for desc, qty, unit, line_total in LINES:
        pdf.cell(95, 8, desc, border=1)
        pdf.cell(20, 8, str(qty), border=1, align="R")
        pdf.cell(35, 8, f"{unit:,.2f}", border=1, align="R")
        pdf.cell(35, 8, f"{line_total:,.2f}", border=1, align="R", **NL)

    pdf.set_font("Helvetica", "B", 11)
    pdf.cell(150, 9, "TOTAL", border=1, align="R")
    pdf.cell(35, 9, f"{total:,.2f}", border=1, align="R", **NL)

    pdf.output(out)
    return out


if __name__ == "__main__":
    path = build()
    print(f"Factura de muestra creada en: {path}")
    print("Subila desde el dashboard para ver el pipeline y 2 anomalias.")
