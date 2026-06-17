"""Seed: crea las tablas y carga el catalogo de referencia.

Uso:  python seed.py
"""
from __future__ import annotations

import asyncio

from sqlalchemy import delete, select

from db_sql import Catalog, init_db, SessionLocal

# Catalogo de referencia (datos de muestra). Precios estandar para reconciliar.
CATALOG_SEED = [
    ("Laptop Dell Latitude 5440", 1250.00),
    ("Monitor LG UltraWide 34''", 480.00),
    ("Teclado mecanico Logitech MX", 110.00),
    ("Mouse inalambrico Logitech MX Master 3", 95.00),
    ("Webcam Logitech Brio 4K", 200.00),
    ("Auriculares Sony WH-1000XM5", 350.00),
    ("Disco SSD Samsung 1TB NVMe", 120.00),
    ("Memoria RAM Corsair 16GB DDR5", 75.00),
    ("Hub USB-C Anker 7-en-1", 65.00),
    ("Silla ergonomica Herman Miller", 1400.00),
    ("Escritorio regulable en altura", 520.00),
    ("Cable HDMI 2.1 ultra alta velocidad", 18.00),
    ("Router WiFi 6 TP-Link", 130.00),
    ("Impresora laser HP LaserJet", 240.00),
    ("Cartucho de toner HP 26A", 85.00),
]


async def seed() -> None:
    await init_db()
    async with SessionLocal() as session:
        existing = (await session.execute(select(Catalog))).scalars().first()
        if existing:
            print("El catalogo ya tiene datos. Limpiando y recargando...")
            await session.execute(delete(Catalog))

        for name, price in CATALOG_SEED:
            session.add(Catalog(product_name=name, standard_price=price))
        await session.commit()

    print(f"Catalogo cargado: {len(CATALOG_SEED)} productos.")


if __name__ == "__main__":
    asyncio.run(seed())
