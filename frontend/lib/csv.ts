// Utilidades para generar y descargar CSV del lado del cliente.

/** Escapa un valor para CSV: comillas, comas y saltos de linea. */
function escapeCell(value: unknown): string {
  if (value == null) return "";
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Construye un CSV a partir de encabezados + filas (array de objetos).
 * `columns` define el orden y la clave de cada columna.
 */
export function toCSV<T>(
  columns: { key: keyof T; header: string }[],
  rows: T[]
): string {
  const head = columns.map((c) => escapeCell(c.header)).join(",");
  const body = rows
    .map((row) => columns.map((c) => escapeCell(row[c.key])).join(","))
    .join("\r\n");
  return `${head}\r\n${body}`;
}

/** Dispara la descarga de un texto como archivo. */
export function downloadCSV(filename: string, csv: string): void {
  // BOM (﻿) para que Excel reconozca UTF-8 (acentos, simbolos).
  const blob = new Blob(["﻿" + csv], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
