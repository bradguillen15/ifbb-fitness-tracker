"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LineChart } from "@/components/charts/LineChart";
import { GuestBanner } from "@/components/shell/GuestBanner";
import { PageHeader } from "@/components/shell/PageHeader";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { TONE_CLASS } from "@/components/ui/tone";
import { buildChart } from "@/domain/chart";
import { CATEGORY_COLORS, CATEGORY_IDS, CATEGORY_LABELS } from "@/domain/catalog";
import { formatDateEs, todayISO } from "@/domain/dates";
import {
  DEFAULT_RANGE,
  RANGES,
  comparableSessions,
  deltaTone,
  exerciseDeltas,
  exerciseSeries,
  filterByCategory,
  filterByRange,
  formatSigned,
  personalBests,
  totalDeltas,
  type RangeId,
} from "@/domain/stats";
import type { CategoryId } from "@/domain/types";
import { useAppData, useCatalog } from "@/hooks/useAppData";

const selectClass =
  "rounded-[10px] border border-border bg-bg px-2 text-text font-[inherit]";

function deltaSentence(delta: number | null): string {
  if (delta === null) return "Sin comparación";
  if (delta === 0) return "Igual que la anterior";
  return `${formatSigned(delta)} vs anterior`;
}

export function HomeScreen() {
  const { ready, data } = useAppData();
  const catalog = useCatalog();
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [range, setRange] = useState<RangeId>(DEFAULT_RANGE);
  const [pickedExercise, setPickedExercise] = useState<string | null>(null);

  const exerciseId = pickedExercise ?? `${data.profile?.mainCategory ?? "bronce"}-1`;

  // Computed only once storage is read: the current date must never be part of the prerender.
  const view = useMemo(() => {
    if (!ready) return null;
    const today = todayISO();
    const comparable = comparableSessions(data.sessions);
    const inRange = filterByRange(comparable, range, today);
    const list = filterByCategory(inRange, category);
    const deltas = totalDeltas(data.sessions);
    const bests = personalBests(data.sessions);
    const series = exerciseSeries(inRange, exerciseId);
    const exDeltas = exerciseDeltas(data.sessions, exerciseId);
    return { list, deltas, bests, series, exDeltas };
  }, [ready, data.sessions, range, category, exerciseId]);

  const header = (
    <>
      <PageHeader title="Tu progreso" />
      <GuestBanner />
    </>
  );

  if (!ready || !catalog || !view) {
    return (
      <>
        {header}
        <LoadingBlock />
      </>
    );
  }

  if (data.sessions.length === 0) {
    return (
      <>
        {header}
        <section className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface px-6 py-10 text-center">
          <p className="font-display m-0 text-[20px] font-bold">Aún no tienes sesiones</p>
          <p className="m-0 max-w-[280px] text-[14px] text-muted">
            Registra tu primera sesión del circuito y aquí verás cómo suben tus repeticiones.
          </p>
        </section>
        <div className="flex-1" />
        <RegisterButton />
      </>
    );
  }

  const { list, deltas, bests, series, exDeltas } = view;
  const last = list[list.length - 1];
  const lastDelta = last ? (deltas.get(last.id) ?? null) : null;
  const bestCategory = category === "all" ? last?.categoryId : category;
  const bestTotal = bestCategory ? bests.totalByCategory[bestCategory] : undefined;

  const totalModel = buildChart(
    list.map((s) => ({ value: s.totalReps, group: s.categoryId })),
    336,
    170,
    46,
    12,
  );

  const exLast = series[series.length - 1];
  const exDelta = exLast ? (exDeltas.get(exLast.session.id) ?? null) : null;
  const exBest = bests.byExercise[exerciseId];
  const exCategory = (exerciseId.split("-")[0] as CategoryId) ?? "bronce";
  const exModel = buildChart(
    series.map((p) => ({ value: p.reps, group: p.session.categoryId })),
    336,
    120,
    36,
    10,
  );

  const exerciseOptions = catalog.categories.flatMap((c) =>
    c.exercises.map((e) => ({
      value: e.id,
      label: `${c.name} · ${e.order}. ${e.name}`,
    })),
  );

  return (
    <>
      {header}

      <CategoryPills
        includeAll
        value={category}
        onChange={(v) => setCategory(v)}
      />

      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="m-0 text-[12px] text-muted">Repeticiones totales · última sesión</p>
            <p className="font-display tnum mt-0.5 mb-0 text-[30px] font-bold">
              {last ? `${last.totalReps} reps` : "-"}
            </p>
            {last && (
              <p className={`tnum m-0 text-[13px] ${TONE_CLASS[deltaTone(lastDelta)]}`}>
                {deltaSentence(lastDelta)}
              </p>
            )}
            {bestTotal !== undefined && bestCategory && (
              <p className="tnum mt-0.5 mb-0 text-[12px] text-muted">
                Mejor total en {CATEGORY_LABELS[bestCategory]}: {bestTotal}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="rango-a" className="sr-only">
              Rango de tiempo
            </label>
            <select
              id="rango-a"
              value={range}
              onChange={(e) => setRange(e.target.value as RangeId)}
              className={`${selectClass} h-11 text-[13px]`}
            >
              {RANGES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <LineChart
          key={`${category}-${range}-${list.length}`}
          model={totalModel}
          width={336}
          height={170}
          colorFor={(g) => CATEGORY_COLORS[g as CategoryId]}
          ariaLabel={`Gráfica de repeticiones totales por sesión. ${list.length} ${
            list.length === 1 ? "sesión" : "sesiones"
          } en el rango. Usa las flechas para recorrer los puntos.`}
          emptyText="No hay sesiones en este rango."
          tipLimits={[70, 266]}
          renderTip={(i) => (
            <span className="tnum">
              <strong>{list[i].totalReps} reps</strong> · {CATEGORY_LABELS[list[i].categoryId]}
              <br />
              {formatDateEs(list[i].date)}
            </span>
          )}
        />

        <div className="flex gap-3.5 text-[12px] text-muted">
          {CATEGORY_IDS.map((id) => (
            <span key={id} className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-full"
                style={{ background: CATEGORY_COLORS[id] }}
              />
              {CATEGORY_LABELS[id]}
            </span>
          ))}
          <span className="tnum ml-auto">
            {list.length} {list.length === 1 ? "sesión" : "sesiones"}
          </span>
        </div>
      </section>

      <section className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
        <label htmlFor="ej-a" className="text-[12px] text-muted">
          Ver un ejercicio
        </label>
        <select
          id="ej-a"
          value={exerciseId}
          onChange={(e) => setPickedExercise(e.target.value)}
          className={`${selectClass} h-11 px-3 text-[14px]`}
        >
          {exerciseOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <LineChart
          key={`${exerciseId}-${range}-${series.length}`}
          model={exModel}
          width={336}
          height={120}
          colorFor={() => CATEGORY_COLORS[exCategory]}
          ariaLabel="Gráfica de repeticiones del ejercicio elegido. Usa las flechas para recorrer los puntos."
          emptyText="Sin sesiones de este ejercicio en el rango."
          tipLimits={[60, 276]}
          renderTip={(i) => (
            <span className="tnum">
              <strong>{series[i].reps} reps</strong> · {formatDateEs(series[i].session.date)}
            </span>
          )}
        />

        <div className="grid grid-cols-3 gap-2">
          <Stat label="Última" value={exLast ? String(exLast.reps) : "-"} />
          <Stat
            label="Cambio"
            value={exDelta === null ? "-" : formatSigned(exDelta)}
            toneClass={TONE_CLASS[deltaTone(exDelta)]}
          />
          <Stat label="Mejor" value={exBest !== undefined ? String(exBest) : "-"} />
        </div>
      </section>

      <div className="flex-1" />
      <RegisterButton />
    </>
  );
}

function Stat({
  label,
  value,
  toneClass = "",
}: {
  label: string;
  value: string;
  toneClass?: string;
}) {
  return (
    <div className="rounded-[10px] bg-bg p-2.5">
      <p className="m-0 text-[11px] text-muted">{label}</p>
      <p className={`tnum mt-0.5 mb-0 text-[18px] font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}

function RegisterButton() {
  return (
    <Link
      href="/registrar"
      className="pressable flex h-14 items-center justify-center rounded-2xl bg-accent text-[16px] font-bold text-bg no-underline"
    >
      + Registrar sesión
    </Link>
  );
}
