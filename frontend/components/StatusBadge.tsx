"use client";

import type { DocStatus } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

const STYLE: Record<DocStatus, { cls: string; dot: string; key: string }> = {
  processing: {
    cls: "bg-accent-amber/10 text-accent-amber border-accent-amber/20",
    dot: "bg-accent-amber animate-pulse",
    key: "status.processing",
  },
  done: {
    cls: "bg-accent-green/10 text-accent-green border-accent-green/20",
    dot: "bg-accent-green",
    key: "status.done",
  },
  error: {
    cls: "bg-accent-red/10 text-accent-red border-accent-red/20",
    dot: "bg-accent-red",
    key: "status.error",
  },
};

export default function StatusBadge({ status }: { status: DocStatus }) {
  const { t } = useI18n();
  const s = STYLE[status] ?? STYLE.processing;
  return (
    <span className={`pill border ${s.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {t(s.key)}
    </span>
  );
}
