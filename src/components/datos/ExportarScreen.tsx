"use client";

import { toast } from "sonner";
import { PageHeader } from "@/components/shell/PageHeader";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { buildExportFile, exportFileName } from "@/data/exportFile";
import { formatDateEs, todayISO } from "@/domain/dates";
import { exportReminder } from "@/domain/reminder";
import { useAppData } from "@/hooks/useAppData";
import { downloadTextFile } from "@/lib/download";

export function ExportarScreen() {
  const { store, ready, data } = useAppData();

  if (!ready) {
    return (
      <>
        <PageHeader title="Exportar datos" />
        <LoadingBlock />
      </>
    );
  }

  const hasData = data.sessions.length > 0 || data.profile !== null;
  const reminder = exportReminder(data);
  const lastExport = data.lastExportedAt ? formatDateEs(todayISO(new Date(data.lastExportedAt))) : null;

  const exportNow = async () => {
    const now = new Date();
    downloadTextFile(exportFileName(now), JSON.stringify(buildExportFile(data, now), null, 2));
    toast.success("Archivo exportado");
    try {
      await store.markExported(now.toISOString());
    } catch {
      toast.error("El archivo se descargó, pero no pudimos registrar la fecha de exportación.");
    }
  };

  return (
    <>
      <PageHeader title="Exportar datos" />
      <section className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4 text-[14px]">
        <p className="m-0">
          Descarga un archivo JSON con tu perfil y tus sesiones. Guárdalo para no perder tu
          historial o para llevarlo a otro dispositivo con Importar datos.
        </p>
        <p className="tnum m-0 text-[13px] text-muted">
          {data.sessions.length} {data.sessions.length === 1 ? "sesión" : "sesiones"} ·{" "}
          {lastExport ? `Última exportación: ${lastExport}` : "Nunca exportado"}
        </p>
        {reminder && (
          <p className="m-0 text-[13px] text-accent">
            {reminder === "never"
              ? "Aún no tienes una copia. Exporta ahora."
              : "Tu última copia tiene más de 14 días. Exporta de nuevo."}
          </p>
        )}
      </section>
      {!hasData && (
        <p className="m-0 text-[13px] text-muted">Todavía no hay datos para exportar.</p>
      )}
      <div className="flex-1" />
      <button
        type="button"
        disabled={!hasData}
        onClick={() => void exportNow()}
        className="pressable flex h-14 items-center justify-center rounded-2xl bg-accent text-[16px] font-bold text-bg disabled:opacity-50"
      >
        Descargar archivo
      </button>
    </>
  );
}
