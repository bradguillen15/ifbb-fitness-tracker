"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { PageHeader } from "@/components/shell/PageHeader";
import { formatDate } from "@/domain/dates";
import { DEFAULT_SESSION_RANKING_FILTERS, rankAttendees, type SessionRankingFilters } from "@/domain/teams";
import { useI18n } from "@/hooks/useLocale";
import type { Attendee, TeamSessionDetail } from "@/server/data/teamsRepository";
import { CategorySexFilters } from "./CategorySexFilters";

interface TeamSessionScreenProps {
  teamName: string;
  detail: TeamSessionDetail;
  currentUserId: string;
}

/**
 * One team session: a leaderboard of who linked a session that day (former members flagged).
 * The place and the total stay on the row; the stations open in an accordion. Category and sex
 * filters recompute the positions inside the filtered list, on the client.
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
          <ol aria-label={t.teams.dayRanking} className="m-0 flex list-none flex-col gap-2 p-0">
            {ranked.map((entry) => (
              <AttendeeRow key={entry.sessionId} attendee={entry} rank={entry.rank} isYou={entry.userId === currentUserId} />
            ))}
          </ol>
        )}
        {unranked.length > 0 && (
          <>
            <h3 className="font-display m-0 mt-2 text-[14px] font-bold text-muted">{t.teams.incompleteTitle}</h3>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {unranked.map((entry) => (
                <AttendeeRow key={entry.sessionId} attendee={entry} rank={null} isYou={entry.userId === currentUserId} />
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}

/** Place badge. The first three use the medal tones; everyone else stays neutral. */
function rankClass(rank: number | null): string {
  if (rank === 1) return "bg-oro text-bg";
  if (rank === 2) return "bg-plata text-bg";
  if (rank === 3) return "bg-bronce text-bg";
  return "bg-bg text-text";
}

/** One leaderboard row. The place and the total stay visible; the stations open underneath. */
function AttendeeRow({ attendee, rank, isYou }: { attendee: Attendee; rank: number | null; isYou: boolean }) {
  const { t } = useI18n();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  return (
    <li className="overflow-hidden rounded-[14px] border border-border bg-surface">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="pressable hover-surface flex min-h-[60px] w-full items-center gap-3 border-none bg-transparent px-3.5 py-2.5 text-left text-text"
      >
        <span className={`font-display flex size-8 flex-none items-center justify-center rounded-full text-[14px] font-bold ${rankClass(rank)}`}>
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
        <Chevron open={open} />
      </button>
      {open && (
        <ul id={panelId} aria-label={t.teams.exercisesOf(attendee.name)} className="fade-in m-0 flex list-none flex-col border-t border-border px-3.5 pt-1 pb-2">
          {attendee.results.map((result, index) => (
            <li
              key={result.exerciseId}
              className="flex min-h-[34px] items-center justify-between gap-3 border-b text-[13px]"
              style={{ borderBottomColor: "var(--divider-soft)" }}
            >
              <span className="min-w-0 truncate text-text-soft">
                {index + 1}. {result.name}
              </span>
              <span className="tnum font-semibold">{t.teams.stationReps(result.reps)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      className="flex-none text-muted"
      style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform 160ms var(--ease-out)" }}
    >
      <path d="M4 6.5 8 10.5 12 6.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
