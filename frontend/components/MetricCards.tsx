"use client";

import type { Metrics } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

function Card({
  label,
  value,
  accent,
  sub,
}: {
  label: string;
  value: string;
  accent: string;
  sub?: string;
}) {
  return (
    <div className="card group relative overflow-hidden p-5 animate-fade-up">
      <div
        className="absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-20 blur-2xl transition group-hover:opacity-40"
        style={{ background: accent }}
      />
      <div className="text-xs font-medium uppercase tracking-wider text-gray-500">
        {label}
      </div>
      <div className="mt-2 text-3xl font-bold tracking-tight text-white">
        {value}
      </div>
      {sub && <div className="mt-1 text-xs text-gray-500">{sub}</div>}
    </div>
  );
}

export default function MetricCards({ metrics }: { metrics: Metrics }) {
  const { t } = useI18n();
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(metrics.total_value);

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Card
        label={t("metric.documents")}
        value={String(metrics.total_documents)}
        accent="#8b5cf6"
        sub={t("metric.documentsSub", { n: metrics.documents_done })}
      />
      <Card label={t("metric.totalValue")} value={money} accent="#22d3ee" />
      <Card
        label={t("metric.anomalies")}
        value={String(metrics.total_anomalies)}
        accent="#f87171"
        sub={t("metric.anomaliesSub")}
      />
      <Card
        label={t("metric.processing")}
        value={String(metrics.documents_processing)}
        accent="#fbbf24"
        sub={t("metric.processingSub")}
      />
    </div>
  );
}
