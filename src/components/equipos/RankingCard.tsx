"use client";

import { useMemo, useState } from "react";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { OptionToggle } from "@/components/ui/OptionToggle";
import { formatDate } from "@/domain/dates";
import {
  buildTeamRanking,
  defaultRankingFilters,
  type RankCandidate,
  type RankingFilters,
} from "@/domain/teams";
import { useI18n } from "@/hooks/useLocale";
import type { TeamDetail } from "@/server/data/teamsRepository";

/**
 * Overall ranking: each member's best complete session, filtered by category, sex and type.
 * The server sends each member's best session per category and type; filtering is instant on the client.
 */
export function RankingCard({ team, candidates }: { team: TeamDetail; candidates: RankCandidate[] }) {
  const { t, locale } = useI18n();
  const [filters, setFilters] = useState<RankingFilters>(() => defaultRankingFilters(team));
  const ranking = useMemo(() => buildTeamRanking(candidates, filters), [candidates, filters]);
  const kind = (type: "training" | "competition") => (type === "training" ? t.registrar.training : t.registrar.competition);

  return (
    <section aria-label={t.teams.rankingTitle} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-display m-0 text-[18px] font-bold">{t.teams.rankingTitle}</h2>
      <p className="m-0 text-[12px] text-muted">{t.teams.rankingIntro}</p>
      <div role="group" aria-label={t.teams.rankingFilters} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] text-muted">{t.teams.rankingCategory}</span>
          <CategoryPills
            includeAll
            ariaLabel={t.teams.rankingCategory}
            value={filters.categoryId}
            onChange={(categoryId) => setFilters((f) => ({ ...f, categoryId }))}
          />
        </div>
        <OptionToggle
          label={t.sex.label}
          value={filters.sex}
          onChange={(sex) => setFilters((f) => ({ ...f, sex }))}
          inset
          options={[
            { id: "all", label: t.teams.rankingAll },
            { id: "male", label: t.sex.male },
            { id: "female", label: t.sex.female },
          ]}
        />
        <OptionToggle
          label={t.teams.rankingTypeLabel}
          value={filters.type}
          onChange={(type) => setFilters((f) => ({ ...f, type }))}
          inset
          options={[
            { id: "all", label: t.teams.rankingTypes.all },
            { id: "training", label: t.teams.rankingTypes.training },
            { id: "competition", label: t.teams.rankingTypes.competition },
          ]}
        />
      </div>
      {ranking.length === 0 ? (
        <p role="status" className="m-0 text-[14px] text-muted">
          {t.teams.rankingEmpty}
        </p>
      ) : (
        <ol aria-label={t.teams.rankingTitle} className="m-0 flex list-none flex-col gap-2 p-0">
          {ranking.map((entry) => (
            <li key={entry.userId} className="flex items-center gap-3 rounded-[14px] border border-border bg-bg px-3 py-2.5">
              <span className="flex size-[30px] flex-none items-center justify-center rounded-full bg-surface text-[13px] font-bold">
                {entry.rank}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[14px] font-semibold">{entry.name}</span>
                <span className="text-[12px] text-muted">
                  {t.teams.rankingEntry(t.categories[entry.categoryId], formatDate(entry.date, locale), kind(entry.type))}
                </span>
              </span>
              <span className="font-display tnum text-[20px] font-bold">{t.common.reps(entry.totalReps)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
