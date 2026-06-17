"use client";

import Link from "next/link";
import type { DocumentListItem } from "@/lib/types";
import StatusBadge from "./StatusBadge";
import { useI18n } from "@/lib/i18n";

function money(value: number | null, currency: string | null) {
  if (value == null) return "—";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value}`;
  }
}

export default function DocTable({ docs }: { docs: DocumentListItem[] }) {
  const { t } = useI18n();

  if (docs.length === 0) {
    return (
      <div className="card grid place-items-center p-12 text-sm text-gray-600">
        {t("doc.empty")}
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/[0.06] text-left text-xs uppercase tracking-wider text-gray-500">
            <th className="px-5 py-3 font-medium">{t("doc.colDocument")}</th>
            <th className="px-5 py-3 font-medium">{t("doc.colVendor")}</th>
            <th className="px-5 py-3 font-medium">{t("doc.colTotal")}</th>
            <th className="px-5 py-3 font-medium">{t("doc.colAnomalies")}</th>
            <th className="px-5 py-3 font-medium">{t("doc.colStatus")}</th>
          </tr>
        </thead>
        <tbody>
          {docs.map((d) => (
            <tr
              key={d.id}
              className="group border-b border-white/[0.03] transition last:border-0 hover:bg-white/[0.02]"
            >
              <td className="px-5 py-3.5">
                <Link
                  href={`/documents/${d.id}`}
                  className="font-medium text-gray-200 transition group-hover:text-accent-cyan"
                >
                  {d.filename}
                </Link>
              </td>
              <td className="px-5 py-3.5 text-gray-400">
                {d.vendor_name || "—"}
              </td>
              <td className="px-5 py-3.5 tabular-nums text-gray-200">
                {money(d.total_amount, d.currency)}
              </td>
              <td className="px-5 py-3.5">
                {d.anomaly_count > 0 ? (
                  <span className="pill border border-accent-red/20 bg-accent-red/10 text-accent-red">
                    {d.anomaly_count}
                  </span>
                ) : (
                  <span className="text-gray-600">0</span>
                )}
              </td>
              <td className="px-5 py-3.5">
                <StatusBadge status={d.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
