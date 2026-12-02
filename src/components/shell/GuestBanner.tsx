"use client";

import Link from "next/link";
import { exportReminder } from "@/domain/reminder";
import { useAppData } from "@/hooks/useAppData";
import { useAuth } from "@/hooks/useAuth";

const REMINDER_TEXT = {
  never: "Aún no exportas tus datos. Descarga una copia para no perderlos.",
  stale: "Hace más de 14 días que no exportas. Descarga una copia nueva.",
} as const;

export function GuestBanner() {
  const { ready, data } = useAppData();
  const auth = useAuth();
  // Signed-in data lives in the database, so the browser-only warning does not apply.
  if (auth.status !== "guest") return null;
  const reminder = ready ? exportReminder(data) : null;

  return (
    <div
      role="status"
      className="flex items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-[12px] text-muted"
    >
      <span className="flex-1">
        Sin cuenta: tus datos se guardan en este navegador.
        {reminder && <span className="mt-1 block text-accent">{REMINDER_TEXT[reminder]}</span>}
      </span>
      <Link
        href="/exportar"
        className="link-accent inline-flex min-h-11 items-center font-semibold no-underline"
      >
        Exportar
      </Link>
      <Link
        href="/registro"
        className="pressable inline-flex min-h-11 items-center font-semibold text-text no-underline"
      >
        Crear cuenta
      </Link>
    </div>
  );
}
