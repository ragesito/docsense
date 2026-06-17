"use client";

import type { LineItem } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

function n(v: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(v);
}

function ScoreBadge({ score }: { score: number | null }) {
  if (score == null)
    return <span className="text-xs text-gray-600">—</span>;
  const color =
    score >= 80
      ? "text-accent-green"
      : score >= 60
      ? "text-accent-amber"
      : "text-gray-500";
  return <span className={`text-xs font-medium tabular-nums ${color}`}>{n(score)}%</span>;
}

export default function LineItemsTable({ items }: { items: LineItem[] }) {
  const { t } = useI18n();

  if (items.length === 0) {
    return (
      <div className="card grid place-items-center p-8 text-sm text-gray-600">
        {t("line.empty")}
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/[0.06] text-left text-xs uppercase tracking-wider text-gray-500">
            <th className="px-5 py-3 font-medium">{t("line.colDescription")}</th>
            <th className="px-5 py-3 text-right font-medium">{t("line.colQty")}</th>
            <th className="px-5 py-3 text-right font-medium">{t("line.colUnit")}</th>
            <th className="px-5 py-3 text-right font-medium">{t("line.colTotal")}</th>
            <th className="px-5 py-3 text-right font-medium">{t("line.colMatch")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr
              key={it.id}
              className={`border-b border-white/[0.03] align-top last:border-0 ${
                it.is_anomaly ? "bg-accent-red/[0.04]" : ""
              }`}
            >
              <td className="px-5 py-3.5">
                <div className="flex items-start gap-2">
                  {it.is_anomaly && (
                    <span className="mt-0.5 text-accent-red" title="Anomalia">
                      ⚠
                    </span>
                  )}
                  <div>
                    <div className="text-gray-200">{it.description}</div>
                    {it.anomaly_reason && (
                      <div className="mt-1 text-xs text-accent-red/90">
                        {it.anomaly_reason}
                      </div>
                    )}
                  </div>
                </div>
              </td>
              <td className="px-5 py-3.5 text-right tabular-nums text-gray-300">
                {n(it.quantity)}
              </td>
              <td className="px-5 py-3.5 text-right tabular-nums text-gray-300">
                {n(it.unit_price)}
              </td>
              <td className="px-5 py-3.5 text-right tabular-nums text-gray-200">
                {n(it.line_total)}
              </td>
              <td className="px-5 py-3.5 text-right">
                <ScoreBadge score={it.match_score} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
