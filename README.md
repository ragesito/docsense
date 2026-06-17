# DocSense — Inteligencia documental con IA

Subís una factura en PDF → un pipeline con IA extrae los datos estructurados →
los reconcilia contra un catálogo de referencia → marca anomalías → todo
aparece en un dashboard con log de auditoría en vivo.

## Stack

| Capa | Tecnología |
|------|-----------|
| Frontend | Next.js 14 (App Router) · TypeScript · Tailwind · Recharts |
| Backend | Python · FastAPI · Uvicorn · pdfplumber · OpenAI · rapidfuzz |
| DB relacional | PostgreSQL (Neon) vía SQLAlchemy async + asyncpg |
| DB no relacional | MongoDB (Atlas) vía motor |
| Tiempo real | WebSocket nativo de FastAPI |

### Por qué dos bases

- **PostgreSQL** = *system of record*: registros estructurados con relaciones y
  consultas (`documents`, `line_items`, `catalog`).
- **MongoDB** = lo crudo y variable: respuesta cruda del LLM (`raw_documents`) y
  el log de auditoría append-only (`audit_log`).

## El pipeline (6 pasos)

1. **uploaded** — se crea la fila en `documents` (processing) + raw en Mongo.
2. **extracting** — pdfplumber: PDF → texto.
3. **analyzing** — gpt-4o-mini: texto → JSON estructurado.
4. **validating** — esquema + recálculo aritmético.
5. **reconciling** — fuzzy match (rapidfuzz) contra catálogo + anomalías.
6. **done** — escribe `line_items`, actualiza `documents`, loguea "done".

Cada paso emite un evento por WebSocket y una entrada al `audit_log`.

### Detección de anomalías
- **Aritmética**: `line_total ≠ quantity × unit_price`.
- **Desviación de precio**: `|unit_price − catalog_price| / catalog_price > 20%`.

## Puesta en marcha

### 0. Requisitos
- Python 3.11+ y Node 18+
- Cuentas (free tier): [Neon](https://neon.tech), [MongoDB Atlas](https://mongodb.com/atlas), OpenAI API key.

### 1. Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows (PowerShell: .venv\Scripts\Activate.ps1)
pip install -r requirements.txt

copy .env.example .env            # luego editá .env con tus credenciales
python seed.py                    # crea tablas + carga el catálogo
python make_sample.py             # (opcional) genera samples/factura_demo.pdf
uvicorn main:app --reload         # API en http://localhost:8000  (docs: /docs)
```

> **Importante (.env):** el `DATABASE_URL` de Neon debe usar el driver async:
> `postgresql+asyncpg://USER:PASS@HOST/DB?ssl=require`

### 2. Frontend
```bash
cd frontend
npm install
copy .env.local.example .env.local   # apunta al backend (:8000)
npm run dev                          # http://localhost:3000
```

### 3. Probar
Abrí http://localhost:3000, arrastrá `backend/samples/factura_demo.pdf` a la
zona de upload y mirá el pipeline en vivo. Esa factura trae **2 anomalías**
intencionales (una aritmética y una de precio).

## Estructura

```
mini-SinergIA/
├── backend/
│   ├── main.py          # FastAPI: rutas REST + WebSocket
│   ├── pipeline.py      # los 6 pasos
│   ├── llm.py           # extracción con OpenAI
│   ├── matching.py      # fuzzy match + anomalías
│   ├── db_sql.py        # modelos SQLAlchemy + sesión async
│   ├── db_mongo.py      # cliente motor + helpers
│   ├── schemas.py       # modelos Pydantic
│   ├── ws.py            # gestor de conexiones WebSocket
│   ├── seed.py          # carga el catálogo
│   └── make_sample.py   # genera una factura PDF de muestra
└── frontend/
    ├── app/             # dashboard + detalle + layout
    ├── components/      # UploadZone, DocTable, Charts, etc.
    └── lib/             # api.ts (fetch + WS) + types.ts
```
