"use client";

import type { AuditEntry } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

const LEVEL_COLOR: Record<string, string> = {
  info: "bg-accent-violet",
  success: "bg-accent-green",
  error: "bg-accent-red",
  warning: "bg-accent-amber",
};

function time(ts: string) {
  try {
    return new Date(ts).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function AuditTimeline({ entries }: { entries: AuditEntry[] }) {
  const { t } = useI18n();
  if (entries.length === 0) {
    return <div className="text-sm text-gray-600">{t("audit.empty")}</div>;
  }

  return (
    <ol className="relative space-y-4 pl-5">
      <span className="absolute left-[5px] top-1 h-[calc(100%-0.5rem)] w-px bg-white/[0.08]" />
      {entries.map((e, i) => (
        <li key={i} className="relative">
          <span
            className={`absolute -left-5 top-1 h-2.5 w-2.5 rounded-full ${
              LEVEL_COLOR[e.level] ?? "bg-gray-500"
            } ring-4 ring-base-950`}
          />
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-gray-200">{e.message}</span>
            <span className="shrink-0 text-[11px] tabular-nums text-gray-600">
              {time(e.timestamp)}
            </span>
          </div>
          <span className="text-[11px] uppercase tracking-wider text-gray-600">
            {e.stage}
          </span>
        </li>
      ))}
    </ol>
  );
}
