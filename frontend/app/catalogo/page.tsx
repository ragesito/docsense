"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type {
  CatalogCreate,
  CatalogItem,
  DuplicateGroup,
  ParsedCatalogItem,
} from "@/lib/types";
import Modal from "@/components/Modal";
import { useI18n } from "@/lib/i18n";
import { downloadCSV, toCSV } from "@/lib/csv";

const PAGE_SIZE = 20; // productos por pagina

function money(value: number | null) {
  if (value == null) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

// Tarjeta de resumen con glow (misma estética que el dashboard)
function SummaryCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: string;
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
    </div>
  );
}

// Avatar con inicial del producto, en un degradado segun el nombre
const AVATAR_GRADIENTS = [
  "from-violet-500/30 to-fuchsia-500/30",
  "from-cyan-500/30 to-blue-500/30",
  "from-emerald-500/30 to-teal-500/30",
  "from-amber-500/30 to-orange-500/30",
  "from-pink-500/30 to-rose-500/30",
  "from-indigo-500/30 to-violet-500/30",
];

function Avatar({ name }: { name: string }) {
  const letter = name.trim().charAt(0).toUpperCase() || "?";
  const g = AVATAR_GRADIENTS[letter.charCodeAt(0) % AVATAR_GRADIENTS.length];
  return (
    <span
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${g} text-sm font-semibold text-white/90 ring-1 ring-white/10`}
    >
      {letter}
    </span>
  );
}

// Formulario de alta/edición (vive dentro de un Modal)
function ProductForm({
  initial,
  onSubmit,
  onCancel,
  busy,
}: {
  initial?: CatalogItem;
  onSubmit: (data: CatalogCreate) => void;
  onCancel: () => void;
  busy: boolean;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(initial?.product_name ?? "");
  const [price, setPrice] = useState(
    initial ? String(initial.standard_price) : ""
  );
  const [min, setMin] = useState(
    initial?.min_price != null ? String(initial.min_price) : ""
  );
  const [max, setMax] = useState(
    initial?.max_price != null ? String(initial.max_price) : ""
  );
  const [err, setErr] = useState<string | null>(null);

  const submit = () => {
    if (!name.trim()) return setErr(t("cat.errName"));
    const p = Number(price);
    if (Number.isNaN(p) || p < 0) return setErr(t("cat.errPrice"));
    const minN = min.trim() === "" ? null : Number(min);
    const maxN = max.trim() === "" ? null : Number(max);
    if (minN != null && maxN != null && minN > maxN)
      return setErr(t("cat.errMinMax"));
    setErr(null);
    onSubmit({
      product_name: name.trim(),
      standard_price: p,
      min_price: minN,
      max_price: maxN,
    });
  };

  const field =
    "w-full rounded-xl border border-white/10 bg-base-900 px-3 py-2 text-sm text-gray-200 outline-none transition placeholder:text-gray-600 focus:border-accent-violet/50";

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-1 block text-xs text-gray-500">
          {t("cat.formProduct")}
        </label>
        <input
          className={field}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("cat.formProductPh")}
          autoFocus
        />
      </div>
      <div>
        <label className="mb-1 block text-xs text-gray-500">
          {t("cat.formStdPrice")}
        </label>
        <input
          className={field}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="1250"
          inputMode="decimal"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-gray-500">
            {t("cat.formMin")}
          </label>
          <input
            className={field}
            value={min}
            onChange={(e) => setMin(e.target.value)}
            placeholder="—"
            inputMode="decimal"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-500">
            {t("cat.formMax")}
          </label>
          <input
            className={field}
            value={max}
            onChange={(e) => setMax(e.target.value)}
            placeholder="—"
            inputMode="decimal"
          />
        </div>
      </div>
      <p className="text-[11px] text-gray-600">{t("cat.formRangeHint")}</p>

      {err && <div className="text-xs text-accent-red">{err}</div>}

      <div className="flex justify-end gap-2 pt-2">
        <button
          onClick={onCancel}
          className="rounded-xl border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5"
        >
          {t("cat.cancel")}
        </button>
        <button onClick={submit} disabled={busy} className="btn-primary">
          {busy ? t("cat.saving") : t("cat.save")}
        </button>
      </div>
    </div>
  );
}

// Modal de importación con IA
function AiImportModal({
  onClose,
  onImported,
  notify,
}: {
  onClose: () => void;
  onImported: () => void;
  notify: (msg: string, kind: "ok" | "err") => void;
}) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [items, setItems] = useState<ParsedCatalogItem[] | null>(null);
  const [saving, setSaving] = useState(false);

  const parse = async () => {
    if (!text.trim()) return;
    setParsing(true);
    try {
      const res = await api.aiParseCatalog(text);
      setItems(res.items);
      if (res.items.length === 0) notify(t("cat.toastNoProducts"), "err");
    } catch (e) {
      notify(e instanceof Error ? e.message : t("cat.errAI"), "err");
    } finally {
      setParsing(false);
    }
  };

  const save = async () => {
    if (!items || items.length === 0) return;
    setSaving(true);
    try {
      await api.bulkCreateCatalog(
        items.map((i) => ({
          product_name: i.product_name,
          standard_price: i.standard_price,
          min_price: i.min_price,
          max_price: i.max_price,
        }))
      );
      notify(t("cat.toastBulkAdded", { n: items.length }), "ok");
      onImported();
      onClose();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("cat.errSave"), "err");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={t("cat.importTitle")} maxWidth="max-w-2xl">
      {!items ? (
        <div className="space-y-3">
          <p className="text-xs text-gray-500">{t("cat.importHelp")}</p>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            placeholder={t("cat.importPlaceholder")}
            className="w-full rounded-xl border border-white/10 bg-base-900 px-3 py-2 font-mono text-xs text-gray-200 outline-none focus:border-accent-violet/50"
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5"
            >
              {t("cat.cancel")}
            </button>
            <button
              onClick={parse}
              disabled={parsing || !text.trim()}
              className="btn-primary"
            >
              {parsing ? t("cat.analyzing") : t("cat.importAnalyze")}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-gray-500">
            {t("cat.importDetected", { n: items.length })}
          </p>
          <div className="max-h-72 overflow-auto rounded-xl border border-white/10">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-base-850 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2">{t("cat.importColProduct")}</th>
                  <th className="px-3 py-2 text-right">{t("cat.importColPrice")}</th>
                  <th className="px-3 py-2 text-right">{t("cat.importColRange")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, i) => (
                  <tr key={i} className="border-t border-white/[0.04]">
                    <td className="px-3 py-2 text-gray-200">
                      {it.product_name}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-gray-300">
                      {money(it.standard_price)}
                    </td>
                    <td className="px-3 py-2 text-right text-xs text-gray-500">
                      {it.min_price != null || it.max_price != null
                        ? `${money(it.min_price)} – ${money(it.max_price)}`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setItems(null)}
              className="rounded-xl border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5"
            >
              {t("cat.importBack")}
            </button>
            <button onClick={save} disabled={saving} className="btn-primary">
              {saving
                ? t("cat.importAdding")
                : t("cat.importAddN", { n: items.length })}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function CatalogPage() {
  const { t } = useI18n();
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const [toast, setToast] = useState<{ msg: string; kind: "ok" | "err" } | null>(
    null
  );
  const notify = useCallback((msg: string, kind: "ok" | "err") => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 3500);
  }, []);

  // Modales
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogItem | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<CatalogItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  // Dedupe
  const [dedupeRunning, setDedupeRunning] = useState(false);
  const [dupGroups, setDupGroups] = useState<DuplicateGroup[] | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.catalog(true); // traemos todos; filtramos en cliente
      setItems(data);
      setError(null);
    } catch (e) {
      setError(
        e instanceof Error ? t("cat.error", { msg: e.message }) : "Error"
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    return items
      .filter((i) => (showArchived ? true : !i.is_archived))
      .filter((i) =>
        i.product_name.toLowerCase().includes(query.trim().toLowerCase())
      );
  }, [items, query, showArchived]);

  // Paginacion: 20 productos por pagina (lado cliente)
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  // Si cambian filtros/busqueda, volvemos a la pagina 1
  useEffect(() => {
    setPage(1);
  }, [query, showArchived]);
  const safePage = Math.min(page, pageCount); // clamp por si se borran items
  const pageItems = visible.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const activeItems = items.filter((i) => !i.is_archived);
  const avg = activeItems.length
    ? activeItems.reduce((a, i) => a + i.standard_price, 0) / activeItems.length
    : 0;

  // Acciones
  const openCreate = () => {
    setEditing(undefined);
    setFormOpen(true);
  };
  const openEdit = (item: CatalogItem) => {
    setEditing(item);
    setFormOpen(true);
  };

  const submitForm = async (data: CatalogCreate) => {
    setBusy(true);
    try {
      if (editing) {
        await api.updateCatalogItem(editing.id, data);
        notify(t("cat.toastUpdated"), "ok");
      } else {
        await api.createCatalogItem(data);
        notify(t("cat.toastAdded"), "ok");
      }
      setFormOpen(false);
      await load();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("cat.errSave"), "err");
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await api.deleteCatalogItem(toDelete.id);
      notify(t("cat.toastDeleted"), "ok");
      setToDelete(null);
      await load();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("cat.errDelete"), "err");
    }
  };

  const toggleArchive = async (item: CatalogItem) => {
    try {
      await api.archiveCatalogItem(item.id);
      notify(
        item.is_archived ? t("cat.toastRestored") : t("cat.toastArchived"),
        "ok"
      );
      await load();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("cat.errGeneric"), "err");
    }
  };

  const runDedupe = async () => {
    setDedupeRunning(true);
    try {
      const res = await api.aiDedupeCatalog();
      setDupGroups(res.groups);
      if (res.groups.length === 0) notify(t("cat.toastNoDupes"), "ok");
    } catch (e) {
      notify(e instanceof Error ? e.message : t("cat.errAI"), "err");
    } finally {
      setDedupeRunning(false);
    }
  };

  const nameById = (id: number) =>
    items.find((i) => i.id === id)?.product_name ?? `#${id}`;

  const exportCsv = () => {
    const csv = toCSV(
      [
        { key: "product_name", header: "product_name" },
        { key: "standard_price", header: "standard_price" },
        { key: "min_price", header: "min_price" },
        { key: "max_price", header: "max_price" },
        { key: "is_archived", header: "is_archived" },
      ],
      visible
    );
    downloadCSV("catalog.csv", csv);
  };

  return (
    <div className="space-y-8">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed right-6 top-20 z-[60] animate-fade-up rounded-xl border px-4 py-3 text-sm shadow-glow ${
            toast.kind === "ok"
              ? "border-accent-green/30 bg-accent-green/10 text-accent-green"
              : "border-accent-red/30 bg-accent-red/10 text-accent-red"
          }`}
        >
          {toast.msg}
        </div>
      )}

      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          {t("cat.title")}
        </h1>
        <p className="text-sm text-gray-500">{t("cat.subtitle")}</p>
      </div>

      {error && (
        <div className="card border-accent-red/20 p-4 text-sm text-accent-red">
          {error}
        </div>
      )}

      {/* Resumen */}
      <div className="grid grid-cols-2 gap-4 sm:max-w-2xl sm:grid-cols-3">
        <SummaryCard
          label={t("cat.summaryActive")}
          value={loading ? "—" : String(activeItems.length)}
          accent="#8b5cf6"
        />
        <SummaryCard
          label={t("cat.summaryAvg")}
          value={loading ? "—" : money(avg)}
          accent="#22d3ee"
        />
        <div className="col-span-2 sm:col-span-1">
          <SummaryCard
            label={t("cat.summaryArchived")}
            value={loading ? "—" : String(items.length - activeItems.length)}
            accent="#fbbf24"
          />
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={openCreate} className="btn-primary">
          {t("cat.btnAdd")}
        </button>
        <button
          onClick={() => setImportOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-accent-cyan/30 bg-accent-cyan/10 px-4 py-2.5 text-sm font-semibold text-accent-cyan transition hover:bg-accent-cyan/20"
        >
          {t("cat.btnImport")}
        </button>
        <button
          onClick={runDedupe}
          disabled={dedupeRunning}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm text-gray-300 transition hover:bg-white/5 disabled:opacity-50"
        >
          {dedupeRunning ? t("cat.analyzing") : t("cat.btnDedupe")}
        </button>
        <button
          onClick={exportCsv}
          disabled={visible.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm text-gray-300 transition hover:bg-white/5 disabled:opacity-40"
        >
          ⬇ {t("common.exportCsv")}
        </button>

        <div className="ml-auto flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-400">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="accent-accent-violet"
            />
            {t("cat.showArchived")}
          </label>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("cat.search")}
            className="w-44 rounded-xl border border-white/10 bg-base-850/70 px-3 py-2 text-sm text-gray-200 outline-none transition placeholder:text-gray-600 focus:border-accent-violet/50"
          />
        </div>
      </div>

      {/* Resultado dedupe */}
      {dupGroups && dupGroups.length > 0 && (
        <div className="card border-accent-amber/20 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-accent-amber">
              {t("cat.dupTitle", { n: dupGroups.length })}
            </h3>
            <button
              onClick={() => setDupGroups(null)}
              className="text-xs text-gray-500 hover:text-white"
            >
              {t("cat.close")}
            </button>
          </div>
          <ul className="space-y-2 text-sm">
            {dupGroups.map((g, i) => (
              <li key={i} className="rounded-lg bg-white/[0.02] p-3">
                <div className="font-medium text-gray-200">{g.canonical_name}</div>
                <div className="mt-1 text-xs text-gray-500">
                  {g.catalog_ids.map(nameById).join("  ·  ")}
                </div>
                {g.reason && (
                  <div className="mt-1 text-xs text-gray-600">{g.reason}</div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Tabla */}
      {loading ? (
        <div className="card shimmer h-64" />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-semibold text-gray-300">
              {t("cat.products")}
            </h2>
            <span className="text-xs text-gray-600">
              {visible.length === 1
                ? t("cat.resultsOne", { n: visible.length })
                : t("cat.resultsMany", { n: visible.length })}
            </span>
          </div>
          <div className="card overflow-hidden">
            <div className="max-h-[560px] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-base-850/95 backdrop-blur">
                  <tr className="border-b border-white/[0.06] text-left text-xs uppercase tracking-wider text-gray-500">
                    <th className="px-5 py-3 font-medium">
                      {t("cat.colProduct")}
                    </th>
                    <th className="px-5 py-3 text-right font-medium">
                      {t("cat.colStandardPrice")}
                    </th>
                    <th className="px-5 py-3 text-center font-medium">
                      {t("cat.colRange")}
                    </th>
                    <th className="px-5 py-3 text-right font-medium">
                      {t("cat.colActions")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((item) => (
                    <tr
                      key={item.id}
                      className={`group border-b border-white/[0.03] transition last:border-0 hover:bg-white/[0.025] ${
                        item.is_archived ? "opacity-60" : ""
                      }`}
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={item.product_name} />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-gray-100">
                              {item.product_name}
                            </div>
                            {item.is_archived && (
                              <span className="text-[10px] uppercase tracking-wider text-gray-600">
                                {t("cat.archivedBadge")}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right text-base font-semibold tabular-nums text-accent-cyan">
                        {money(item.standard_price)}
                      </td>
                      <td className="px-5 py-3 text-center">
                        {item.min_price != null || item.max_price != null ? (
                          <span className="pill border border-accent-cyan/20 bg-accent-cyan/10 text-accent-cyan">
                            {money(item.min_price)} – {money(item.max_price)}
                          </span>
                        ) : (
                          <span className="pill border border-white/[0.08] bg-white/[0.03] text-gray-500">
                            ± 20%
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5 text-xs opacity-60 transition group-hover:opacity-100">
                          <button
                            onClick={() => openEdit(item)}
                            title={t("cat.edit")}
                            className="rounded-lg border border-white/10 px-2.5 py-1 text-gray-300 transition hover:border-accent-violet/40 hover:bg-accent-violet/10 hover:text-white"
                          >
                            {t("cat.edit")}
                          </button>
                          <button
                            onClick={() => toggleArchive(item)}
                            title={item.is_archived ? t("cat.restore") : t("cat.archive")}
                            className="rounded-lg border border-white/10 px-2.5 py-1 text-gray-300 transition hover:bg-white/5 hover:text-white"
                          >
                            {item.is_archived ? t("cat.restore") : t("cat.archive")}
                          </button>
                          <button
                            onClick={() => setToDelete(item)}
                            title={t("cat.delete")}
                            className="rounded-lg border border-accent-red/20 px-2.5 py-1 text-accent-red transition hover:bg-accent-red/10"
                          >
                            {t("cat.delete")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {visible.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-12 text-center text-sm text-gray-600"
                      >
                        {t("cat.emptyProducts")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Paginacion */}
          {pageCount > 1 && (
            <div className="flex items-center justify-between px-1">
              <span className="text-xs text-gray-600">
                {t("cat.showing")}{" "}
                <span className="text-gray-400">
                  {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, visible.length)}
                </span>{" "}
                {t("cat.of")}{" "}
                <span className="text-gray-400">{visible.length}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-gray-300 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t("cat.prev")}
                </button>
                {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    onClick={() => setPage(n)}
                    className={`h-8 w-8 rounded-lg border text-xs transition ${
                      n === safePage
                        ? "border-accent-violet/50 bg-accent-violet/20 font-semibold text-white"
                        : "border-white/10 text-gray-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <button
                  onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                  disabled={safePage === pageCount}
                  className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-gray-300 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t("cat.next")}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal alta/edición */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? t("cat.modalEdit") : t("cat.modalAdd")}
      >
        <ProductForm
          initial={editing}
          busy={busy}
          onSubmit={submitForm}
          onCancel={() => setFormOpen(false)}
        />
      </Modal>

      {/* Confirmación de borrado */}
      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title={t("cat.deleteTitle")}
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-400">
            {t("cat.deleteBody", { name: toDelete?.product_name ?? "" })}
          </p>
          <p className="text-xs text-gray-600">{t("cat.deleteHint")}</p>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setToDelete(null)}
              className="rounded-xl border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5"
            >
              {t("cat.cancel")}
            </button>
            <button
              onClick={confirmDelete}
              className="rounded-xl bg-accent-red/90 px-4 py-2 text-sm font-semibold text-white hover:bg-accent-red"
            >
              {t("cat.deleteConfirm")}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal importación IA */}
      {importOpen && (
        <AiImportModal
          onClose={() => setImportOpen(false)}
          onImported={load}
          notify={notify}
        />
      )}
    </div>
  );
}
