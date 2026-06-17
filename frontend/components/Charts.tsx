"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Metrics } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

const VIOLET = "#8b5cf6";
const RED = "#f87171";

function ChartCard({
  title,
  children,
  empty,
  emptyLabel,
}: {
  title: string;
  children: React.ReactNode;
  empty: boolean;
  emptyLabel: string;
}) {
  return (
    <div className="card p-5">
      <h3 className="mb-4 text-sm font-semibold text-gray-300">{title}</h3>
      {empty ? (
        <div className="grid h-48 place-items-center text-sm text-gray-600">
          {emptyLabel}
        </div>
      ) : (
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            {children as React.ReactElement}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

const tooltipStyle = {
  background: "#16161f",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 12,
  color: "#e5e7eb",
  fontSize: 12,
};

export default function Charts({ metrics }: { metrics: Metrics }) {
  const { t } = useI18n();
  const vendors = metrics.spend_by_vendor.slice(0, 6);
  const anomalies = metrics.anomalies_by_document.slice(0, 6).map((a) => ({
    ...a,
    document:
      a.document.length > 16 ? a.document.slice(0, 15) + "…" : a.document,
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title={t("chart.spendByVendor")}
        empty={vendors.length === 0}
        emptyLabel={t("chart.noData")}
      >
        <BarChart data={vendors} margin={{ top: 4, right: 8, bottom: 4, left: -16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis
            dataKey="vendor"
            tick={{ fill: "#9ca3af", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            tick={{ fill: "#6b7280", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
          <Bar dataKey="total" radius={[6, 6, 0, 0]} fill={VIOLET} />
        </BarChart>
      </ChartCard>

      <ChartCard
        title={t("chart.anomaliesByDoc")}
        empty={anomalies.length === 0}
        emptyLabel={t("chart.noData")}
      >
        <BarChart data={anomalies} margin={{ top: 4, right: 8, bottom: 4, left: -16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis
            dataKey="document"
            tick={{ fill: "#9ca3af", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: "#6b7280", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
          <Bar dataKey="anomalies" radius={[6, 6, 0, 0]}>
            {anomalies.map((_, i) => (
              <Cell key={i} fill={RED} />
            ))}
          </Bar>
        </BarChart>
      </ChartCard>
    </div>
  );
}
