"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shell/PageHeader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { parseImport, type ExportFile, type ImportSummary } from "@/data/exportFile";
import { formatDateEs, todayISO } from "@/domain/dates";
import { useAppData } from "@/hooks/useAppData";
import { useAuth } from "@/hooks/useAuth";

const MAX_FILE_BYTES = 5 * 1024 * 1024;

interface Loaded {
  file: ExportFile;
  summary: ImportSummary;
}

export function ImportarScreen() {
  const router = useRouter();
  const { store, ready, data } = useAppData();
  const signedIn = useAuth().status === "user";
  const where = signedIn ? "tu cuenta" : "este navegador";
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  if (!ready) {
    return (
      <>
        <PageHeader title="Importar datos" />
        <LoadingBlock />
      </>
    );
  }

  const onFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    setLoaded(null);
    setError(null);
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError("El archivo es demasiado grande (máximo 5 MB).");
    } else {
      const result = parseImport(await file.text());
      if (result.ok) setLoaded({ file: result.file, summary: result.summary });
      else setError(result.error);
    }
    input.value = "";
  };

  const apply = async () => {
    if (!loaded) return;
    setConfirming(false);
    try {
      await store.replaceData({
        // A file without profile must not erase the profile that is already here.
        profile: loaded.file.profile ?? data.profile,
        sessions: loaded.file.sessions,
      });
    } catch {
      toast.error("No se pudieron importar los datos. Intenta de nuevo.");
      return;
    }
    toast.success("Datos importados");
    router.push("/");
  };

  const summary = loaded?.summary;

  return (
    <>
      <PageHeader title="Importar datos" />
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 text-[14px]">
        <p className="m-0">
          Elige un archivo exportado desde esta app. Sus datos reemplazarán los que hay en {where}.
        </p>
        <label htmlFor="archivo-i" className="text-[12px] text-muted">
          Archivo JSON
        </label>
        <input
          id="archivo-i"
          type="file"
          accept=".json,application/json"
          onChange={(e) => void onFile(e)}
          className="text-[13px] text-muted file:mr-3 file:h-11 file:cursor-pointer file:rounded-[10px] file:border file:border-border file:bg-bg file:px-4 file:font-semibold file:text-text"
        />
      </section>

      {error && (
        <p
          role="alert"
          className="m-0 rounded-xl border border-negative/40 bg-surface p-3 text-[13px] text-negative"
        >
          {error}
        </p>
      )}

      {summary && loaded && (
        <section className="flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-4 text-[14px]">
          <p className="font-display m-0 text-[16px] font-bold">Resumen del archivo</p>
          <p className="tnum m-0 text-muted">
            {summary.sessionCount} {summary.sessionCount === 1 ? "sesión" : "sesiones"}
            {summary.firstDate && summary.lastDate
              ? `, del ${formatDateEs(summary.firstDate)} al ${formatDateEs(summary.lastDate)}`
              : ""}
          </p>
          <p className="m-0 text-muted">
            {summary.profileName
              ? `Perfil: ${summary.profileName}`
              : loaded.file.profile
                ? "Incluye perfil"
                : "No incluye perfil: se conservará el actual."}
          </p>
          <p className="m-0 text-[12px] text-muted">
            Exportado el {formatDateEs(todayISO(new Date(summary.exportedAt)))}
          </p>
          <p className="tnum mt-1 mb-0 text-[13px] text-accent">
            Reemplazará tus {data.sessions.length}{" "}
            {data.sessions.length === 1 ? "sesión actual" : "sesiones actuales"}.
          </p>
        </section>
      )}

      <div className="flex-1" />
      <div className="flex gap-2.5">
        <Link
          href="/"
          className="pressable hover-border flex h-14 flex-1 items-center justify-center rounded-2xl border border-border font-semibold text-text no-underline"
        >
          Cancelar
        </Link>
        <button
          type="button"
          disabled={!loaded}
          onClick={() => setConfirming(true)}
          className="pressable flex h-14 flex-[2] items-center justify-center rounded-2xl bg-accent text-[16px] font-bold text-bg disabled:opacity-50"
        >
          Importar datos
        </button>
      </div>

      <ConfirmDialog
        open={confirming}
        title="¿Reemplazar tus datos?"
        message={`Se borrarán las sesiones guardadas en ${where} y se cargarán las del archivo. Esta acción no se puede deshacer.`}
        confirmLabel="Reemplazar"
        onConfirm={() => void apply()}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
