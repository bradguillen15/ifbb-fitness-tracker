"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { toast } from "sonner";
import { GuestBanner } from "@/components/shell/GuestBanner";
import { PageHeader } from "@/components/shell/PageHeader";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { RegisterButton } from "@/components/ui/RegisterButton";
import { TONE_CLASS } from "@/components/ui/tone";
import { CATEGORY_COLORS, formatWeight } from "@/domain/catalog";
import { formatDate } from "@/domain/dates";
import {
  deltaTone,
  filterByCategory,
  formatSigned,
  sortChronological,
  totalDeltas,
} from "@/domain/stats";
import type { CategoryId, Session } from "@/domain/types";
import { useAppData } from "@/hooks/useAppData";
import { useAuth } from "@/hooks/useAuth";
import { useSessionTeamLinks } from "@/hooks/useSessionTeamLinks";
import { linkSessionAction } from "@/server/actions/teams";
import type { SessionTeamLink } from "@/server/data/teamsRepository";
import { useI18n } from "@/hooks/useLocale";
import { ProgressSummary } from "./ProgressSummary";

export function HistorialScreen() {
  const { t } = useI18n();
  const { store, ready, data } = useAppData();
  const auth = useAuth();
  const teamLinks = useSessionTeamLinks(auth.status === "user");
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
        <PageHeader title={t.historial.title} />
        <LoadingBlock />
      </>
    );
  }

  if (data.sessions.length === 0) {
    return (
      <>
        <PageHeader title={t.historial.title} />
        <GuestBanner />
        <section className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface px-6 py-10 text-center">
          <p className="font-display m-0 text-[20px] font-bold">{t.historial.emptyTitle}</p>
          <p className="m-0 max-w-[280px] text-[14px] text-muted">
            {t.historial.emptyText}
          </p>
        </section>
        <div className="flex-1" />
        <Link
          href="/registrar"
          className="pressable hover-accent flex h-14 items-center justify-center rounded-2xl bg-accent text-[16px] font-bold text-bg no-underline"
        >
          {t.home.registerCta}
        </Link>
      </>
    );
  }

  const effectiveOpen = openId === undefined ? (rows[0]?.id ?? null) : openId;

  const undo = async (session: Session, teamSessionId: string | undefined) => {
    try {
      await store.restoreSession(session);
    } catch {
      toast.error(t.historial.undoFailed);
      return;
    }
    // Deleting the session also removed its team association.
    if (!teamSessionId) return;
    const linked = await linkSessionAction({ sessionId: session.id, teamSessionId }).catch(() => null);
    if (!linked?.ok) toast.error(t.teams.formLinkFailed);
  };

  const remove = async (session: Session) => {
    const teamSessionId = teamLinks.get(session.id)?.teamSessionId;
    try {
      await store.deleteSession(session.id);
    } catch {
      toast.error(t.historial.deleteFailed);
      return;
    }
    toast(t.historial.deleted, {
      duration: 6000,
      action: {
        label: t.historial.undo,
        onClick: () => void undo(session, teamSessionId),
      },
    });
  };

  return (
    <>
      <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-6">
        <PageHeader title={t.historial.title} />
        <CategoryPills includeAll compact value={category} onChange={setCategory} />
        <RegisterButton placement="header" />
      </div>
      <GuestBanner />
      <ProgressSummary category={category} />
      <p className="m-0 text-[12px] text-muted lg:text-[13px]">
        {rows.length === 0 ? t.historial.noneInCategory : t.historial.summary(rows.length)}
      </p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 lg:gap-3">
        {rows.map((session) => (
          <SessionCard
            key={session.id}
            session={session}
            delta={deltas.get(session.id) ?? null}
            teamLink={teamLinks.get(session.id) ?? null}
            open={effectiveOpen === session.id}
            onToggle={() => setOpenId(effectiveOpen === session.id ? null : session.id)}
            onDelete={() => void remove(session)}
          />
        ))}
      </ul>
      <div className="flex-1 lg:hidden" />
      <RegisterButton placement="bottom" />
    </>
  );
}

interface SessionCardProps {
  session: Session;
  delta: number | null;
  /** Read-only: where the session was linked to a team, if it was. */
  teamLink: SessionTeamLink | null;
  open: boolean;
  onToggle: () => void;
  onDelete: () => void;
}

function SessionCard({ session, delta, teamLink, open, onToggle, onDelete }: SessionCardProps) {
  const { t, locale } = useI18n();
  const panelId = useId();
  const deltaLabel = !session.complete
    ? t.historial.incomplete
    : delta === null
      ? t.historial.first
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
          <span className="text-[14px] font-semibold">{formatDate(session.date, locale)}</span>
          <span className="text-[12px] text-muted">
            {t.categories[session.categoryId]} · {t.historial.types[session.type]}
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
      {teamLink && <TeamLinkLabel link={teamLink} />}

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
                <span className="text-muted"> · {formatWeight(result.weightKg, locale, t.common.bodyWeight)}</span>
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
              {t.historial.edit}
            </Link>
            <button
              type="button"
              onClick={onDelete}
              className="pressable inline-flex min-h-11 items-center text-[13px] font-semibold text-negative"
            >
              {t.historial.delete}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/**
 * Small read-only note under a linked session. It stays after the member left the team, but then
 * it is plain text: the label never grants access to the team page.
 */
function TeamLinkLabel({ link }: { link: SessionTeamLink }) {
  const { t, locale } = useI18n();
  const sessionName = link.teamSessionName ?? t.teams.sessionLabel(formatDate(link.date, locale));
  const text = t.historial.teamLink(link.teamName, sessionName);
  return (
    <p className="m-0 px-3.5 pb-2.5 text-[12px] text-muted lg:px-6">
      {link.member ? (
        <Link href={`/equipos/${link.teamId}/sesiones/${link.teamSessionId}`} className="link-accent no-underline">
          {text}
        </Link>
      ) : (
        text
      )}
    </p>
  );
}
