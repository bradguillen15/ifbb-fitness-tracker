"use client";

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
  findExercise,
  firstExerciseId,
} from "@/domain/catalog";
import { formatDate, todayISO } from "@/domain/dates";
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
import { useI18n } from "@/hooks/useLocale";
import type { Dictionary } from "@/i18n";
import { BestMarks } from "./BestMarks";
import { HomeInfo } from "./HomeInfo";
import { RegisterButton } from "./RegisterButton";
import { Stat } from "./Stat";

const HEADER_CLASS =
  "flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-5 lg:gap-y-4";

const selectClass =
  "rounded-[10px] border border-border bg-bg px-2 text-text font-[inherit]";

function deltaSentence(delta: number | null, t: Dictionary): string {
  if (delta === null) return t.home.noComparison;
  if (delta === 0) return t.home.sameAsPrevious;
  return t.home.vsPrevious(formatSigned(delta));
}

export function HomeScreen() {
  const { t, locale } = useI18n();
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
        {t.home.timeRange}
      </label>
      <select
        id={id}
        value={range}
        onChange={(e) => setRange(e.target.value as RangeId)}
        className={`${selectClass} h-11 text-[13px] hover-border lg:px-3 lg:text-[14px]`}
      >
        {RANGES.map((r) => (
          <option key={r.id} value={r.id}>
            {t.ranges[r.id]}
          </option>
        ))}
      </select>
    </>
  );

  const title = <PageHeader title={t.home.title} className="lg:order-1" />;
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
          <p className="font-display m-0 text-[20px] font-bold">{t.home.emptyTitle}</p>
          <p className="m-0 max-w-[280px] text-[14px] text-muted lg:max-w-[360px]">
            {t.home.emptyText}
          </p>
        </section>
        <HomeInfo />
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
            <p className="m-0 text-[12px] text-muted">{t.home.totalRepsLastSession}</p>
            <p className="font-display tnum mt-0.5 mb-0 text-[30px] font-bold lg:text-[38px]">
              {last ? t.common.reps(last.totalReps) : "-"}
            </p>
            {last && (
              <p className={`tnum m-0 text-[13px] ${TONE_CLASS[deltaTone(lastDelta)]}`}>
                {deltaSentence(lastDelta, t)}
              </p>
            )}
            {bestTotal !== undefined && bestCategory && (
              <p className="tnum mt-0.5 mb-0 text-[12px] text-muted">
                {t.home.bestTotalIn(t.categories[bestCategory], bestTotal)}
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
          ariaLabel={t.home.totalChartLabel(list.length)}
          emptyText={t.home.totalChartEmpty}
          tipMargin={84}
          renderTip={(i) => (
            <span className="tnum">
              <strong>{t.common.reps(list[i].totalReps)}</strong> · {t.categories[list[i].categoryId]}
              <br />
              {formatDate(list[i].date, locale)}
              {list[i].type === "competition" && ` · ${t.home.competition}`}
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
              {t.categories[id]}
            </span>
          ))}
          <span className="tnum ml-auto">
            {t.common.sessions(list.length)}
          </span>
        </div>
      </section>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-6">
      <section className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4 lg:p-6">
        <label htmlFor="ej-a" className="text-[12px] text-muted">
          {t.home.viewExercise}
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
          ariaLabel={t.home.exerciseChartLabel}
          emptyText={t.home.exerciseChartEmpty}
          tipMargin={60}
          renderTip={(i) => (
            <span className="tnum">
              <strong>{t.common.reps(series[i].reps)}</strong> · {formatDate(series[i].session.date, locale)}
            </span>
          )}
        />

        <div className="grid grid-cols-3 gap-2">
          <Stat label={t.home.statLast} value={exLast ? String(exLast.reps) : "-"} />
          <Stat
            label={t.home.statChange}
            value={exDelta === null ? "-" : formatSigned(exDelta)}
            toneClass={TONE_CLASS[deltaTone(exDelta)]}
          />
          <Stat label={t.home.statBest} value={exBest !== undefined ? String(exBest) : "-"} />
        </div>
      </section>

      <BestMarks
        totalByCategory={bests.totalByCategory}
        sessionCount={data.sessions.length}
        lastSessionDate={lastSessionDate}
      />
      </div>

      <HomeInfo />

      <div className="flex-1 lg:hidden" />
      <RegisterButton placement="bottom" />
    </>
  );
}
