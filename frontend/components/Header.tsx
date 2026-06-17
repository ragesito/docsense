"use client";

import Link from "next/link";
import { useI18n, type Lang } from "@/lib/i18n";

function LanguageSwitcher() {
  const { lang, setLang } = useI18n();
  const langs: { code: Lang; label: string }[] = [
    { code: "en", label: "EN" },
    { code: "it", label: "IT" },
  ];
  return (
    <div className="flex items-center rounded-lg border border-white/10 p-0.5">
      {langs.map((l) => (
        <button
          key={l.code}
          onClick={() => setLang(l.code)}
          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
            lang === l.code
              ? "bg-accent-violet/20 text-white"
              : "text-gray-500 hover:text-gray-300"
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

export default function Header() {
  const { t } = useI18n();
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-base-950/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-accent-violet to-accent-cyan text-base-950 font-black">
            D
          </span>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight text-white">
              DocSense
            </div>
            <div className="text-[11px] text-gray-500">{t("nav.tagline")}</div>
          </div>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <Link
            href="/"
            className="rounded-lg px-3 py-1.5 text-gray-400 transition hover:bg-white/[0.04] hover:text-white"
          >
            {t("nav.dashboard")}
          </Link>
          <Link
            href="/catalogo"
            className="rounded-lg px-3 py-1.5 text-gray-400 transition hover:bg-white/[0.04] hover:text-white"
          >
            {t("nav.catalog")}
          </Link>
          <a
            href="http://localhost:8000/docs"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg px-3 py-1.5 text-gray-400 transition hover:bg-white/[0.04] hover:text-white"
          >
            {t("nav.api")}
          </a>
          <div className="ml-2">
            <LanguageSwitcher />
          </div>
        </nav>
      </div>
    </header>
  );
}
