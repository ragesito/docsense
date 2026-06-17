"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import type { DocumentDetail } from "@/lib/types";
import StatusBadge from "@/components/StatusBadge";
import LineItemsTable from "@/components/LineItemsTable";
import AuditTimeline from "@/components/AuditTimeline";
import { useI18n } from "@/lib/i18n";
import { downloadCSV, toCSV } from "@/lib/csv";

export default function DocumentDetailPage() {
  const { t } = useI18n();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showRaw, setShowRaw] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let alive = true;

    const load = async () => {
      try {
        const d = await api.document(id);
        if (!alive) return;
        setDoc(d);
        setError(null);
        // Si sigue procesando, refrescamos hasta que termine.
        if (d.status === "processing") {
          timer = setTimeout(load, 1500);
        }
      } catch (e) {
        if (alive)
          setError(e instanceof Error ? e.message : t("detail.loadError"));
      }
    };

    void load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [id, t]);

  if (error) {
    return (
      <div className="card border-accent-red/20 p-6 text-sm text-accent-red">
        {error}
        <div className="mt-3">
          <Link href="/" className="text-accent-cyan underline">
            {t("detail.back")}
          </Link>
        </div>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="space-y-4">
        <div className="card shimmer h-24" />
        <div className="card shimmer h-64" />
      </div>
    );
  }

  const money =
    doc.total_amount != null
      ? new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: doc.currency || "USD",
        }).format(doc.total_amount)
      : "—";

  return (
    <div className="space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-sm text-gray-500 transition hover:text-gray-300"
      >
        {t("detail.back")}
      </Link>

      {/* Cabecera */}
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold tracking-tight text-white">
                {doc.filename}
              </h1>
              <StatusBadge status={doc.status} />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
              <Field label={t("detail.vendor")} value={doc.vendor_name || "—"} />
              <Field label={t("detail.date")} value={doc.document_date || "—"} />
              <Field label={t("detail.total")} value={money} strong />
              <Field
                label={t("detail.anomalies")}
                value={String(doc.anomaly_count)}
                danger={doc.anomaly_count > 0}
              />
            </div>
          </div>
        </div>
        {doc.error && (
          <div className="mt-4 rounded-xl border border-accent-red/20 bg-accent-red/5 p-3 text-sm text-accent-red">
            {doc.error}
          </div>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr,320px]">
        {/* Lineas */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-300">
              {t("detail.lineItems")}
            </h2>
            {doc.line_items.length > 0 && (
              <button
                onClick={() => {
                  const csv = toCSV(
                    [
                      { key: "description", header: "description" },
                      { key: "quantity", header: "quantity" },
                      { key: "unit_price", header: "unit_price" },
                      { key: "line_total", header: "line_total" },
                      { key: "match_score", header: "match_score" },
                      { key: "is_anomaly", header: "is_anomaly" },
                      { key: "anomaly_reason", header: "anomaly_reason" },
                    ],
                    doc.line_items
                  );
                  const base = doc.filename.replace(/\.pdf$/i, "");
                  downloadCSV(`${base}.csv`, csv);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-gray-300 transition hover:bg-white/5 hover:text-white"
              >
                ⬇ {t("common.exportCsv")}
              </button>
            )}
          </div>
          <LineItemsTable items={doc.line_items} />

          {doc.extracted_text && (
            <div className="card p-4">
              <button
                onClick={() => setShowRaw((s) => !s)}
                className="text-xs font-medium text-gray-400 hover:text-white"
              >
                {showRaw ? "▾" : "▸"} {t("detail.rawText")}
              </button>
              {showRaw && (
                <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-base-950 p-3 text-xs text-gray-400">
                  {doc.extracted_text}
                </pre>
              )}
            </div>
          )}
        </section>

        {/* Auditoria */}
        <aside className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-300">
            {t("detail.auditLog")}
          </h2>
          <div className="card p-5">
            <AuditTimeline entries={doc.audit_log} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  strong,
  danger,
}: {
  label: string;
  value: string;
  strong?: boolean;
  danger?: boolean;
}) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-gray-600">
        {label}
      </div>
      <div
        className={`mt-0.5 ${
          danger
            ? "text-accent-red"
            : strong
            ? "font-semibold text-white"
            : "text-gray-200"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
