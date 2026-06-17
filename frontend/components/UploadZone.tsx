"use client";

import { useCallback, useRef, useState } from "react";
import { api, openDocumentSocket } from "@/lib/api";
import type { WsEvent } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

// Las 6 etapas del pipeline, en orden (espejo de STAGES en pipeline.py).
// labelKey -> clave de traduccion.
const STAGES = [
  { key: "uploaded", labelKey: "upload.received" },
  { key: "extracting", labelKey: "upload.extracting" },
  { key: "analyzing", labelKey: "upload.analyzing" },
  { key: "validating", labelKey: "upload.validating" },
  { key: "reconciling", labelKey: "upload.reconciling" },
  { key: "done", labelKey: "upload.done" },
];

type Phase = "idle" | "uploading" | "processing" | "done" | "error";

export default function UploadZone({ onDone }: { onDone?: () => void }) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<Phase>("idle");
  const [dragging, setDragging] = useState(false);
  const [currentStage, setCurrentStage] = useState<string>("");
  const [message, setMessage] = useState<string>("");
  const [filename, setFilename] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);
  const socketRef = useRef<WebSocket | null>(null);

  const reset = () => {
    setPhase("idle");
    setCurrentStage("");
    setMessage("");
    setFilename("");
  };

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        setPhase("error");
        setMessage(t("upload.onlyPdf"));
        return;
      }
      setFilename(file.name);
      setPhase("uploading");
      setMessage("");

      try {
        const res = await api.upload(file);
        setPhase("processing");
        setCurrentStage("uploaded");

        const ws = openDocumentSocket(res.id);
        socketRef.current = ws;
        ws.onmessage = (ev) => {
          // Solo usamos la etapa (stage); el texto se traduce en el cliente.
          const data: WsEvent = JSON.parse(ev.data);
          setCurrentStage(data.stage);
          if (data.stage === "done") {
            setPhase("done");
            ws.close();
            onDone?.();
          } else if (data.stage === "error" || data.level === "error") {
            setPhase("error");
            setMessage(t("upload.errorTitle"));
            ws.close();
            onDone?.();
          }
        };
        ws.onerror = () => {
          setPhase("error");
          setMessage(t("upload.connectionLost"));
        };
      } catch (e) {
        setPhase("error");
        setMessage(e instanceof Error ? e.message : t("upload.failed"));
      }
    },
    [onDone, t]
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const stageIndex = STAGES.findIndex((s) => s.key === currentStage);
  const currentStageKey = STAGES.find((s) => s.key === currentStage)?.labelKey;
  const statusLine =
    phase === "uploading"
      ? t("upload.uploading")
      : currentStageKey
      ? t(currentStageKey)
      : "";

  // --- Vista de progreso / resultado ---
  if (phase === "processing" || phase === "done" || phase === "uploading") {
    return (
      <div className="card animate-fade-up p-6">
        <div className="mb-5 flex items-center justify-between">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-white">
              {filename || t("upload.document")}
            </div>
            <div className="text-xs text-gray-500">{statusLine}</div>
          </div>
          {phase === "done" && (
            <button
              onClick={reset}
              className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-gray-300 hover:bg-white/5"
            >
              {t("upload.another")}
            </button>
          )}
        </div>

        <ol className="space-y-2.5">
          {STAGES.map((s, i) => {
            const active = i === stageIndex && phase !== "done";
            const complete = phase === "done" || i < stageIndex;
            return (
              <li key={s.key} className="flex items-center gap-3">
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px] ${
                    complete
                      ? "border-accent-green/30 bg-accent-green/15 text-accent-green"
                      : active
                      ? "border-accent-violet/40 bg-accent-violet/15 text-accent-violet"
                      : "border-white/10 bg-white/[0.02] text-gray-600"
                  }`}
                >
                  {complete ? "✓" : i + 1}
                </span>
                <span
                  className={`text-sm ${
                    complete
                      ? "text-gray-300"
                      : active
                      ? "font-medium text-white"
                      : "text-gray-600"
                  }`}
                >
                  {t(s.labelKey)}
                </span>
                {active && (
                  <span className="ml-1 h-1.5 w-1.5 animate-ping rounded-full bg-accent-violet" />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  // --- Vista de error ---
  if (phase === "error") {
    return (
      <div className="card animate-fade-up border-accent-red/20 p-6">
        <div className="text-sm font-semibold text-accent-red">
          {t("upload.errorTitle")}
        </div>
        <div className="mt-1 text-xs text-gray-400">{message}</div>
        <button
          onClick={reset}
          className="mt-4 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-gray-300 hover:bg-white/5"
        >
          {t("upload.retry")}
        </button>
      </div>
    );
  }

  // --- Dropzone inicial ---
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      onClick={() => inputRef.current?.click()}
      className={`card flex cursor-pointer flex-col items-center justify-center gap-3 border-2 border-dashed p-10 text-center transition ${
        dragging
          ? "border-accent-violet/60 bg-accent-violet/5 shadow-glow"
          : "border-white/10 hover:border-white/20"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-accent-violet/20 to-accent-cyan/20 text-2xl">
        ⬆
      </div>
      <div>
        <div className="text-sm font-semibold text-white">
          {t("upload.dropTitle")}
        </div>
        <div className="text-xs text-gray-500">{t("upload.dropSub")}</div>
      </div>
    </div>
  );
}
