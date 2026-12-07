"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shell/PageHeader";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { TONE_CLASS } from "@/components/ui/tone";
import { CATEGORY_COLORS, CATEGORY_LABELS, formatWeight } from "@/domain/catalog";
import { formatDateEs } from "@/domain/dates";
import {
  deltaTone,
  filterByCategory,
  formatSigned,
  sortChronological,
  totalDeltas,
} from "@/domain/stats";
import type { CategoryId, Session } from "@/domain/types";
import { useAppData } from "@/hooks/useAppData";

const TYPE_LABEL = { training: "Entrenamiento", competition: "Competencia" } as const;

export function HistorialScreen() {
  const { store, ready, data } = useAppData();
  const [category, setCategory] = useState<CategoryId | "all">("all");
  // undefined = nobody chose yet, so the newest session starts open like in the design.
  const [openId, setOpenId] = useState<string | null | undefined>(undefined);

  const deltas = useMemo(() => totalDeltas(data.sessions), [data.sessions]);
  const rows = useMemo(
    () => filterByCategory(sortChronological(data.sessions).reverse(), category),
    [data.sessions, category],
  );

  if (!ready) {
    return (
      <>
        <PageHeader title="Historial" />
        <LoadingBlock />
      </>
    );
  }

  if (data.sessions.length === 0) {
    return (
      <>
        <PageHeader title="Historial" />
        <section className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface px-6 py-10 text-center">
          <p className="font-display m-0 text-[20px] font-bold">Aún no tienes sesiones</p>
          <p className="m-0 max-w-[280px] text-[14px] text-muted">
            Cuando registres una sesión aparecerá aquí, de la más reciente a la más vieja.
          </p>
        </section>
        <div className="flex-1" />
        <Link
          href="/registrar"
          className="pressable flex h-14 items-center justify-center rounded-2xl bg-accent text-[16px] font-bold text-bg no-underline"
        >
          + Registrar sesión
        </Link>
      </>
    );
  }

  const effectiveOpen = openId === undefined ? (rows[0]?.id ?? null) : openId;

  const remove = async (session: Session) => {
    try {
      await store.deleteSession(session.id);
    } catch {
      toast.error("No se pudo borrar la sesión. Intenta de nuevo.");
      return;
    }
    toast("Sesión borrada", {
      duration: 6000,
      action: {
        label: "Deshacer",
        onClick: () =>
          void store.upsertSession(session).catch(() => toast.error("No se pudo deshacer el borrado.")),
      },
    });
  };

  return (
    <>
      <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-6">
        <PageHeader title="Historial" />
        <CategoryPills includeAll compact value={category} onChange={setCategory} />
      </div>
      <p className="m-0 text-[12px] text-muted lg:text-[13px]">
        {rows.length === 0
          ? "No hay sesiones en esta categoría."
          : `${rows.length} ${rows.length === 1 ? "sesión" : "sesiones"}, de la más reciente a la más vieja`}
      </p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 lg:gap-3">
        {rows.map((session) => (
          <SessionCard
            key={session.id}
            session={session}
            delta={deltas.get(session.id) ?? null}
            open={effectiveOpen === session.id}
            onToggle={() => setOpenId(effectiveOpen === session.id ? null : session.id)}
            onDelete={() => void remove(session)}
          />
        ))}
      </ul>
    </>
  );
}

interface SessionCardProps {
  session: Session;
  delta: number | null;
  open: boolean;
  onToggle: () => void;
  onDelete: () => void;
}

function SessionCard({ session, delta, open, onToggle, onDelete }: SessionCardProps) {
  const panelId = useId();
  const deltaLabel = !session.complete
    ? "incompleta"
    : delta === null
      ? "primera"
      : formatSigned(delta);

  return (
    <li className="overflow-hidden rounded-[14px] border border-border bg-surface">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="pressable hover-surface flex min-h-[60px] w-full items-center gap-3 border-none bg-transparent px-3.5 py-2.5 text-left text-text lg:min-h-[72px] lg:gap-4 lg:px-6"
      >
        <span
          className="size-2.5 flex-none rounded-full"
          style={{ background: CATEGORY_COLORS[session.categoryId] }}
        />
        <span className="flex flex-1 flex-col">
          <span className="text-[14px] font-semibold">{formatDateEs(session.date)}</span>
          <span className="text-[12px] text-muted">
            {CATEGORY_LABELS[session.categoryId]} · {TYPE_LABEL[session.type]}
          </span>
        </span>
        <span className="flex flex-col items-end">
          <span className="font-display tnum text-[20px] font-bold">{session.totalReps}</span>
          <span
            className={`tnum text-[12px] ${
              session.complete ? TONE_CLASS[deltaTone(delta)] : "text-muted"
            }`}
          >
            {deltaLabel}
          </span>
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          className="fade-in flex flex-col border-t border-border px-3.5 pt-1 pb-3.5 lg:px-6 lg:pt-3 lg:pb-4"
        >
          <div className="flex flex-col lg:grid lg:grid-cols-3 lg:gap-x-8">
          {session.results.map((result, i) => (
            <div
              key={result.exerciseId}
              className="flex min-h-[34px] items-center justify-between gap-3 border-b text-[13px]"
              style={{ borderBottomColor: "var(--divider-soft)" }}
            >
              <span className="text-text-soft">
                {i + 1}. {result.name}
                <span className="text-muted"> · {formatWeight(result.weightKg)}</span>
              </span>
              <span className="tnum font-semibold">{result.reps ?? "—"}</span>
            </div>
          ))}
          </div>
          {session.notes && (
            <p className="mt-2.5 mb-0 text-[13px] whitespace-pre-wrap text-muted">
              {session.notes}
            </p>
          )}
          <div className="flex gap-4 pt-2.5">
            <Link
              href={`/registrar?id=${encodeURIComponent(session.id)}`}
              className="link-accent inline-flex min-h-11 items-center text-[13px] font-semibold no-underline"
            >
              Editar
            </Link>
            <button
              type="button"
              onClick={onDelete}
              className="pressable inline-flex min-h-11 items-center text-[13px] font-semibold text-negative"
            >
              Borrar
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
