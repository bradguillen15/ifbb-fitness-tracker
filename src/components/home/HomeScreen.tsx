"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LineChart } from "@/components/charts/LineChart";
import { GuestBanner } from "@/components/shell/GuestBanner";
import { PageHeader } from "@/components/shell/PageHeader";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { TONE_CLASS } from "@/components/ui/tone";
import {
  CATEGORY_COLORS,
  CATEGORY_IDS,
  CATEGORY_LABELS,
  findExercise,
  firstExerciseId,
} from "@/domain/catalog";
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

const HEADER_CLASS =
  "flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-5 lg:gap-y-4";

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

  const exerciseId =
    pickedExercise ??
    (catalog ? firstExerciseId(catalog, data.profile?.mainCategory ?? "bronce") : undefined) ??
    "";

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

  const rangeSelect = (id: string) => (
    <>
      <label htmlFor={id} className="sr-only">
        Rango de tiempo
      </label>
      <select
        id={id}
        value={range}
        onChange={(e) => setRange(e.target.value as RangeId)}
        className={`${selectClass} h-11 text-[13px] hover-border lg:px-3 lg:text-[14px]`}
      >
        {RANGES.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label}
          </option>
        ))}
      </select>
    </>
  );

  const title = <PageHeader title="Tu progreso" className="lg:order-1" />;
  const banner = <GuestBanner className="lg:order-5 lg:basis-full" />;

  if (!ready || !catalog || !view) {
    return (
      <>
        <div className={HEADER_CLASS}>
          {title}
          {banner}
        </div>
        <LoadingBlock />
      </>
    );
  }

  if (data.sessions.length === 0) {
    return (
      <>
        <div className={HEADER_CLASS}>
          {title}
          <RegisterButton placement="header" />
          {banner}
        </div>
        <section className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface px-6 py-10 text-center lg:py-16">
          <p className="font-display m-0 text-[20px] font-bold">Aún no tienes sesiones</p>
          <p className="m-0 max-w-[280px] text-[14px] text-muted lg:max-w-[360px]">
            Registra tu primera sesión del circuito y aquí verás cómo suben tus repeticiones.
          </p>
        </section>
        <div className="flex-1 lg:hidden" />
        <RegisterButton placement="bottom" />
      </>
    );
  }

  const { list, deltas, bests, series, exDeltas } = view;
  const last = list[list.length - 1];
  const lastDelta = last ? (deltas.get(last.id) ?? null) : null;
  const bestCategory = category === "all" ? last?.categoryId : category;
  const bestTotal = bestCategory ? bests.totalByCategory[bestCategory] : undefined;

  const totalData = list.map((s) => ({ value: s.totalReps, group: s.categoryId }));

  const exLast = series[series.length - 1];
  const exDelta = exLast ? (exDeltas.get(exLast.session.id) ?? null) : null;
  const exBest = bests.byExercise[exerciseId];
  const exCategory = findExercise(catalog, exerciseId)?.category.id ?? "bronce";
  const exData = series.map((p) => ({ value: p.reps, group: p.session.categoryId }));
  const lastSessionDate = data.sessions.reduce((latest, s) => (s.date > latest ? s.date : latest), "");

  const exerciseOptions = catalog.categories.flatMap((c) =>
    c.exercises.map((e) => ({
      value: e.id,
      label: `${c.name} · ${e.order}. ${e.name}`,
    })),
  );

  return (
    <>
      <div className={HEADER_CLASS}>
        {title}
        <CategoryPills
          includeAll
          compact
          value={category}
          onChange={(v) => setCategory(v)}
          className="lg:order-2"
        />
        <div className="hidden lg:order-3 lg:ml-auto lg:block">{rangeSelect("rango-header")}</div>
        <RegisterButton placement="header" />
        {banner}
      </div>

      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:p-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="m-0 text-[12px] text-muted">Repeticiones totales · última sesión</p>
            <p className="font-display tnum mt-0.5 mb-0 text-[30px] font-bold lg:text-[38px]">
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
          <div className="lg:hidden">{rangeSelect("rango-a")}</div>
        </div>

        <LineChart
          key={`${category}-${range}-${list.length}`}
          data={totalData}
          height={170}
          wideHeight={280}
          top={46}
          bottom={12}
          colorFor={(g) => CATEGORY_COLORS[g as CategoryId]}
          isMedal={(i) => list[i].type === "competition"}
          ariaLabel={`Gráfica de repeticiones totales por sesión. ${list.length} ${
            list.length === 1 ? "sesión" : "sesiones"
          } en el rango. Usa las flechas para recorrer los puntos.`}
          emptyText="No hay sesiones en este rango."
          tipMargin={84}
          renderTip={(i) => (
            <span className="tnum">
              <strong>{list[i].totalReps} reps</strong> · {CATEGORY_LABELS[list[i].categoryId]}
              <br />
              {formatDateEs(list[i].date)}
              {list[i].type === "competition" && " · Competencia"}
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

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-6">
      <section className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4 lg:p-6">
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
          data={exData}
          height={120}
          wideHeight={180}
          top={36}
          bottom={10}
          colorFor={() => CATEGORY_COLORS[exCategory]}
          isMedal={(i) => series[i].session.type === "competition"}
          ariaLabel="Gráfica de repeticiones del ejercicio elegido. Usa las flechas para recorrer los puntos."
          emptyText="Sin sesiones de este ejercicio en el rango."
          tipMargin={60}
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

      <section className="hidden flex-col gap-1 rounded-2xl border border-border bg-surface p-6 lg:flex">
        <h2 className="font-display m-0 mb-2 text-[18px] font-bold">Mejores marcas</h2>
        <p className="m-0 mb-2 text-[12px] text-muted">Mejor total en una sesión completa</p>
        {CATEGORY_IDS.map((id) => (
          <div
            key={id}
            className="flex min-h-12 items-center gap-2.5 border-b text-[14px]"
            style={{ borderBottomColor: "var(--divider-soft)" }}
          >
            <span className="size-2.5 rounded-full" style={{ background: CATEGORY_COLORS[id] }} />
            <span className="flex-1">{CATEGORY_LABELS[id]}</span>
            <span className="font-display tnum text-[20px] font-bold">
              {bests.totalByCategory[id] ?? "-"}
            </span>
          </div>
        ))}
        <div className="flex min-h-12 items-center justify-between text-[14px]">
          <span className="text-muted">Sesiones registradas</span>
          <span className="tnum font-semibold">{data.sessions.length}</span>
        </div>
        <div className="flex min-h-12 items-center justify-between text-[14px]">
          <span className="text-muted">Última sesión</span>
          <span className="tnum font-semibold">{formatDateEs(lastSessionDate)}</span>
        </div>
      </section>
      </div>

      <div className="flex-1 lg:hidden" />
      <RegisterButton placement="bottom" />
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

/** Full-width button at the bottom on phones; a compact button in the header on desktop. */
function RegisterButton({ placement }: { placement: "header" | "bottom" }) {
  const layout =
    placement === "header"
      ? "hidden h-12 rounded-xl px-5 text-[15px] lg:order-4 lg:flex"
      : "h-14 rounded-2xl text-[16px] lg:hidden";
  return (
    <Link
      href="/registrar"
      className={`pressable hover-accent flex items-center justify-center bg-accent font-bold text-bg no-underline ${layout}`}
    >
      + Registrar sesión
    </Link>
  );
}
