"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shell/PageHeader";
import { formatDate } from "@/domain/dates";
import { DEFAULT_SESSION_RANKING_FILTERS, rankAttendees, type SessionRankingFilters } from "@/domain/teams";
import { useI18n } from "@/hooks/useLocale";
import { linkSessionAction, unlinkSessionAction } from "@/server/actions/teams";
import type { Attendee, TeamSessionDetail } from "@/server/data/teamsRepository";
import { CategorySexFilters } from "./CategorySexFilters";
import { usePerform } from "./usePerform";

interface TeamSessionScreenProps {
  teamName: string;
  detail: TeamSessionDetail;
  currentUserId: string;
}

/**
 * One team session: everyone who linked a session (former members flagged), reps per station and
 * the ranking of the day, which can be filtered by category and sex (the positions are recomputed
 * inside the filtered list, on the client).
 */
export function TeamSessionScreen({ teamName, detail, currentUserId }: TeamSessionScreenProps) {
  const { t, locale } = useI18n();
  const { teamSession, attendees } = detail;
  const [filters, setFilters] = useState<SessionRankingFilters>(DEFAULT_SESSION_RANKING_FILTERS);
  const { ranked, unranked } = useMemo(() => rankAttendees(attendees, filters), [attendees, filters]);
  const title = teamSession.name ?? t.teams.sessionLabel(formatDate(teamSession.date, locale));

  return (
    <>
      <Link
        href={`/equipos/${teamSession.teamId}`}
        className="link-accent inline-flex min-h-11 items-center self-start text-[13px] font-semibold"
      >
        ← {teamName}
      </Link>
      <PageHeader title={title} />
      <p className="m-0 text-[13px] text-muted">{formatDate(teamSession.date, locale)}</p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
        <section aria-label={t.teams.dayRanking} className="flex flex-col gap-3">
          <h2 className="font-display m-0 text-[18px] font-bold">{t.teams.dayRanking}</h2>
          <p className="m-0 text-[12px] text-muted">{t.teams.attendeesOnly}</p>
          {attendees.length === 0 ? (
            <p className="m-0 text-[14px] text-muted">{t.teams.noAttendees}</p>
          ) : (
            <div role="group" aria-label={t.teams.rankingFilters} className="flex flex-col gap-3">
              <CategorySexFilters filters={filters} onChange={setFilters} />
            </div>
          )}
          {attendees.length > 0 && ranked.length === 0 && unranked.length === 0 && (
            <p role="status" className="m-0 text-[14px] text-muted">
              {t.teams.attendeesNoMatch}
            </p>
          )}
          {ranked.length > 0 && (
            <ol aria-label={t.teams.dayRanking} className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3 p-0">
              {ranked.map((entry) => (
                <AttendeeCard key={entry.sessionId} attendee={entry} rank={entry.rank} isYou={entry.userId === currentUserId} />
              ))}
            </ol>
          )}
          {unranked.length > 0 && (
            <>
              <h3 className="font-display m-0 mt-2 text-[14px] font-bold text-muted">{t.teams.incompleteTitle}</h3>
              <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3 p-0">
                {unranked.map((entry) => (
                  <AttendeeCard key={entry.sessionId} attendee={entry} rank={null} isYou={entry.userId === currentUserId} />
                ))}
              </ul>
            </>
          )}
        </section>
        <LinkMySession detail={detail} />
      </div>
    </>
  );
}

function AttendeeCard({ attendee, rank, isYou }: { attendee: Attendee; rank: number | null; isYou: boolean }) {
  const { t } = useI18n();
  return (
    <li className="flex flex-col gap-2 rounded-[14px] border border-border bg-surface p-3.5">
      <div className="flex items-center gap-3">
        <span className="flex size-[30px] flex-none items-center justify-center rounded-full bg-bg text-[13px] font-bold">
          {rank ?? "–"}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-semibold">
            {attendee.name}
            {isYou ? t.teams.you : ""}
            {attendee.former && <span className="ml-1.5 text-[12px] font-normal text-muted">{t.teams.formerMember}</span>}
          </span>
          <span className="text-[12px] text-muted">
            {t.teams.attendeeMeta(t.categories[attendee.categoryId], attendee.sex ? t.sex[attendee.sex] : null)}
          </span>
        </span>
        <span className="font-display tnum flex-none whitespace-nowrap text-[20px] font-bold">{t.common.reps(attendee.totalReps)}</span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-[13px]">
        {attendee.results.map((result, index) => (
          <li key={result.exerciseId} className="flex justify-between gap-3">
            <span className="min-w-0 truncate text-muted">
              {index + 1}. {result.name}
            </span>
            <span className="tnum font-semibold">{t.teams.stationReps(result.reps)}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** Later linking: pick one of my own sessions of the same date, or unlink the current one. */
function LinkMySession({ detail }: { detail: TeamSessionDetail }) {
  const { t } = useI18n();
  const { perform, busy } = usePerform();
  const candidates = detail.myCandidates;
  const linked = candidates.find((c) => c.linked);
  const [picked, setPicked] = useState("");
  const selected = candidates.some((c) => c.id === picked) ? picked : (candidates.find((c) => !c.linked)?.id ?? "");
  const kind = (type: "training" | "competition") => (type === "training" ? t.registrar.training : t.registrar.competition);

  return (
    <section aria-label={t.teams.linkTitle} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-display m-0 text-[18px] font-bold">{t.teams.linkTitle}</h2>
      {linked && (
        <>
          <p className="m-0 text-[14px]">{t.teams.linkedMine}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void perform(() => unlinkSessionAction({ sessionId: linked.id }), t.teams.unlinked)}
            className="pressable hover-border h-11 rounded-[10px] border border-border px-3 text-[13px] font-semibold text-negative disabled:opacity-40"
          >
            {t.teams.unlink}
          </button>
        </>
      )}
      {candidates.length === 0 ? (
        <>
          <p className="m-0 text-[14px] text-muted">{t.teams.linkNone}</p>
          <Link
            href="/registrar"
            className="pressable hover-border flex h-11 items-center justify-center rounded-[10px] border border-border text-[13px] font-semibold text-text no-underline"
          >
            {t.teams.registerCta}
          </Link>
        </>
      ) : (
        candidates.some((c) => !c.linked) && (
          <>
            <p className="m-0 text-[12px] text-muted">{t.teams.linkIntro}</p>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="equipo-vincular" className="text-[12px] text-muted">
                {t.teams.linkSelect}
              </label>
              <select
                id="equipo-vincular"
                value={selected}
                onChange={(e) => setPicked(e.target.value)}
                className="h-11 rounded-[10px] border border-border bg-bg px-2.5 text-[14px] text-text font-[inherit]"
              >
                {candidates
                  .filter((c) => !c.linked)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {t.teams.linkOption(t.categories[c.categoryId], c.totalReps, kind(c.type), c.notes)}
                    </option>
                  ))}
              </select>
            </div>
            <button
              type="button"
              disabled={busy || !selected}
              onClick={() =>
                void perform(
                  () => linkSessionAction({ sessionId: selected, teamSessionId: detail.teamSession.id }),
                  t.teams.linked,
                )
              }
              className="pressable hover-accent flex h-12 items-center justify-center rounded-xl bg-accent font-bold text-bg disabled:opacity-60"
            >
              {t.teams.link}
            </button>
          </>
        )
      )}
    </section>
  );
}
