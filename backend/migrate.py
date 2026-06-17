"""Migracion idempotente: agrega las columnas nuevas a la tabla catalog.

create_all() de SQLAlchemy solo crea tablas que no existen; no altera las que ya
estan. Por eso, para sumar columnas a una tabla existente, corremos los ALTER a
mano. Postgres soporta "ADD COLUMN IF NOT EXISTS", asi que es seguro correrlo
las veces que haga falta.

Uso:  python migrate.py
"""
from __future__ import annotations

import asyncio

from sqlalchemy import text

from db_sql import engine, init_db

ALTERS = [
    "ALTER TABLE catalog ADD COLUMN IF NOT EXISTS min_price double precision",
    "ALTER TABLE catalog ADD COLUMN IF NOT EXISTS max_price double precision",
    "ALTER TABLE catalog ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false",
]


async def migrate() -> None:
    await init_db()  # crea tablas que falten
    async with engine.begin() as conn:
        for stmt in ALTERS:
            await conn.execute(text(stmt))
    print(f"Migracion OK: {len(ALTERS)} columnas verificadas en 'catalog'.")


if __name__ == "__main__":
    asyncio.run(migrate())
