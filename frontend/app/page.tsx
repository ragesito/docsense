"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { DocumentListItem, Metrics } from "@/lib/types";
import MetricCards from "@/components/MetricCards";
import Charts from "@/components/Charts";
import UploadZone from "@/components/UploadZone";
import DocTable from "@/components/DocTable";
import { useI18n } from "@/lib/i18n";

export default function DashboardPage() {
  const { t } = useI18n();
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [docs, setDocs] = useState<DocumentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, d] = await Promise.all([api.metrics(), api.documents()]);
      setMetrics(m);
      setDocs(d);
      setError(null);
    } catch (e) {
      setError(
        e instanceof Error ? t("dash.backendError", { msg: e.message }) : "Error"
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          {t("dash.title")}
        </h1>
        <p className="text-sm text-gray-500">{t("dash.subtitle")}</p>
      </div>

      {error && (
        <div className="card border-accent-red/20 p-4 text-sm text-accent-red">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="card shimmer h-28" />
          ))}
        </div>
      ) : (
        metrics && <MetricCards metrics={metrics} />
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr,360px]">
        <div className="space-y-8 lg:order-1">
          {metrics && <Charts metrics={metrics} />}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-gray-300">
              {t("dash.documents")}
            </h2>
            <DocTable docs={docs} />
          </section>
        </div>

        <aside className="space-y-3 lg:order-2">
          <h2 className="text-sm font-semibold text-gray-300">
            {t("dash.uploadInvoice")}
          </h2>
          <UploadZone onDone={load} />
        </aside>
      </div>
    </div>
  );
}
