// Tipos compartidos — espejo del contrato del backend (schemas.py).

export type DocStatus = "processing" | "done" | "error";

export interface DocumentListItem {
  id: number;
  filename: string;
  status: DocStatus;
  uploaded_at: string;
  vendor_name: string | null;
  document_date: string | null;
  total_amount: number | null;
  currency: string | null;
  anomaly_count: number;
}

export interface LineItem {
  id: number;
  description: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  matched_catalog_id: number | null;
  match_score: number | null;
  is_anomaly: boolean;
  anomaly_reason: string | null;
}

export interface AuditEntry {
  stage: string;
  message: string;
  level: string;
  timestamp: string;
}

export interface DocumentDetail extends DocumentListItem {
  error: string | null;
  line_items: LineItem[];
  audit_log: AuditEntry[];
  extracted_text: string | null;
  llm_raw_response: Record<string, unknown> | null;
}

export interface CatalogItem {
  id: number;
  product_name: string;
  standard_price: number;
  min_price: number | null;
  max_price: number | null;
  is_archived: boolean;
}

export interface CatalogCreate {
  product_name: string;
  standard_price: number;
  min_price?: number | null;
  max_price?: number | null;
}

export interface CatalogUpdate {
  product_name?: string;
  standard_price?: number;
  min_price?: number | null;
  max_price?: number | null;
  is_archived?: boolean;
}

export interface ParsedCatalogItem {
  product_name: string;
  standard_price: number;
  min_price: number | null;
  max_price: number | null;
}

export interface DuplicateGroup {
  canonical_name: string;
  catalog_ids: number[];
  reason: string;
}

export interface Metrics {
  total_documents: number;
  total_value: number;
  total_anomalies: number;
  documents_done: number;
  documents_processing: number;
  spend_by_vendor: { vendor: string; total: number }[];
  anomalies_by_document: { document: string; anomalies: number }[];
}

export interface UploadResponse {
  id: number;
  filename: string;
  status: DocStatus;
}

// Evento que llega por WebSocket durante el pipeline.
export interface WsEvent {
  document_id: number;
  stage: string;
  message: string;
  level: string;
}
