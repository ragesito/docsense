// Capa de acceso a la API REST + helper de WebSocket.

import type {
  CatalogCreate,
  CatalogItem,
  CatalogUpdate,
  DocumentDetail,
  DocumentListItem,
  DuplicateGroup,
  Metrics,
  ParsedCatalogItem,
  UploadResponse,
} from "./types";

const API =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const WS =
  process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000";

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

async function sendJSON<T>(
  path: string,
  method: "POST" | "PUT" | "DELETE",
  body?: unknown
): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let detail = `${res.status}`;
    try {
      const data = await res.json();
      detail = data.detail ?? detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  metrics: () => getJSON<Metrics>("/api/metrics"),
  documents: () => getJSON<DocumentListItem[]>("/api/documents"),
  document: (id: number) => getJSON<DocumentDetail>(`/api/documents/${id}`),

  // --- Catalogo ---
  catalog: (includeArchived = false) =>
    getJSON<CatalogItem[]>(
      `/api/catalog${includeArchived ? "?include_archived=true" : ""}`
    ),
  createCatalogItem: (data: CatalogCreate) =>
    sendJSON<CatalogItem>("/api/catalog", "POST", data),
  updateCatalogItem: (id: number, data: CatalogUpdate) =>
    sendJSON<CatalogItem>(`/api/catalog/${id}`, "PUT", data),
  archiveCatalogItem: (id: number) =>
    sendJSON<CatalogItem>(`/api/catalog/${id}/archive`, "POST"),
  deleteCatalogItem: (id: number) =>
    sendJSON<void>(`/api/catalog/${id}`, "DELETE"),
  aiParseCatalog: (text: string) =>
    sendJSON<{ items: ParsedCatalogItem[] }>("/api/catalog/ai-parse", "POST", {
      text,
    }),
  bulkCreateCatalog: (items: CatalogCreate[]) =>
    sendJSON<CatalogItem[]>("/api/catalog/bulk", "POST", { items }),
  aiDedupeCatalog: () =>
    sendJSON<{ groups: DuplicateGroup[] }>("/api/catalog/ai-dedupe", "POST"),

  async upload(file: File): Promise<UploadResponse> {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API}/api/documents`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) {
      let detail = `${res.status}`;
      try {
        const body = await res.json();
        detail = body.detail ?? detail;
      } catch {
        /* ignore */
      }
      throw new Error(detail);
    }
    return res.json() as Promise<UploadResponse>;
  },
};

// Abre un WebSocket para seguir el progreso de un documento.
export function openDocumentSocket(documentId: number): WebSocket {
  return new WebSocket(`${WS}/ws/documents/${documentId}`);
}
