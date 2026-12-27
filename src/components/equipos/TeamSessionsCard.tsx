"use client";

import Link from "next/link";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DateField } from "@/components/ui/DateField";
import { TextField } from "@/components/ui/TextField";
import { formatDate } from "@/domain/dates";
import { MAX_TEAM_NAME_LENGTH } from "@/domain/limits";
import { canManageTeam } from "@/domain/teams";
import { useI18n } from "@/hooks/useLocale";
import { useToday } from "@/hooks/useToday";
import { createTeamSessionAction, deleteTeamSessionAction } from "@/server/actions/teams";
import type { TeamDetail, TeamSessionSummary } from "@/server/data/teamsRepository";
import { usePerform } from "./usePerform";

/** Team sessions with their attendance; the leader and the sub-leaders create and delete them. */
export function TeamSessionsCard({ team, sessions }: { team: TeamDetail; sessions: TeamSessionSummary[] }) {
  const { t, locale } = useI18n();
  const { perform, busy } = usePerform();
  const [deleting, setDeleting] = useState<TeamSessionSummary | null>(null);
  const canManage = canManageTeam(team.role);
  const label = (s: TeamSessionSummary) => s.name ?? t.teams.sessionLabel(formatDate(s.date, locale));

  return (
    <div className={canManage ? "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6" : undefined}>
      <section aria-label={t.teams.sessionsTitle} className="flex flex-col gap-3">
        <h2 className="font-display m-0 text-[18px] font-bold tracking-[-0.02em]">{t.teams.sessionsTitle}</h2>
        {sessions.length === 0 ? (
          <p className="m-0 text-[14px] text-muted">{t.teams.sessionsEmpty}</p>
        ) : (
          <ul className={canManage ? "m-0 flex list-none flex-col gap-3 p-0" : "m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2"}>
            {sessions.map((s) => (
              <li
                key={s.id}
                className={
                  canManage
                    ? "flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
                    : "flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
                }
              >
                <div className="min-w-0">
                  <p className="m-0 truncate text-[15px] font-semibold">{label(s)}</p>
                  <p className="m-0 text-[12px] text-muted">
                    {s.name ? `${formatDate(s.date, locale)} · ` : ""}
                    {t.teams.attendees(s.attendeeCount)}
                    {s.attended ? ` · ${t.teams.attended}` : ""}
                  </p>
                </div>
                <div className={canManage ? "flex w-full gap-1.5 sm:w-auto sm:shrink-0" : "mt-auto flex gap-1.5"}>
                  <Link
                    href={`/equipos/${team.id}/sesiones/${s.id}`}
                    aria-label={`${t.teams.openSession}: ${label(s)}`}
                    className={`pressable hover-border flex h-11 items-center justify-center rounded-[10px] border border-border px-3 text-[13px] font-semibold text-text no-underline ${canManage ? "flex-1 sm:flex-none" : "flex-1"}`}
                  >
                    {t.teams.openSession}
                  </Link>
                  {canManage && (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={t.teams.deleteSessionFor(label(s))}
                      onClick={() => setDeleting(s)}
                      className="pressable hover-border h-11 rounded-[10px] px-3 text-[13px] text-negative disabled:opacity-40"
                    >
                      {t.teams.deleteSession}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {canManage && (
        <div className="rounded-2xl border border-border bg-surface p-4">
          <NewTeamSessionForm team={team} />
        </div>
      )}
      <ConfirmDialog
        open={deleting !== null}
        title={t.teams.deleteSessionTitle}
        message={t.teams.deleteSessionMessage}
        confirmLabel={t.teams.deleteSessionConfirm}
        onConfirm={() => {
          const target = deleting;
          setDeleting(null);
          if (target) {
            void perform(
              () => deleteTeamSessionAction({ teamId: team.id, teamSessionId: target.id }),
              t.teams.sessionDeleted,
            );
          }
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

function NewTeamSessionForm({ team }: { team: TeamDetail }) {
  const { t } = useI18n();
  const { perform, busy } = usePerform();
  const today = useToday();
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const date = pickedDate ?? today;
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!date) {
      setError(t.teams.errorDate);
      return;
    }
    setError(null);
    const result = await perform(
      () => createTeamSessionAction({ teamId: team.id, date, name }),
      t.teams.sessionCreated,
    );
    if (result?.ok) setName("");
  };

  return (
    <form onSubmit={submit} noValidate aria-label={t.teams.newSessionTitle} className="flex flex-col gap-3">
      <h3 className="font-display m-0 text-[16px] font-bold">{t.teams.newSessionTitle}</h3>
      <p className="m-0 max-w-[65ch] text-[12px] text-muted">{t.teams.newSessionHint}</p>
      <DateField
        id="equipo-sesion-fecha"
        label={t.teams.sessionDate}
        value={date}
        onChange={setPickedDate}
        error={error ?? undefined}
      />
      <TextField
        id="equipo-sesion-nombre"
        label={t.teams.sessionName}
        value={name}
        maxLength={MAX_TEAM_NAME_LENGTH}
        onChange={(e) => setName(e.target.value)}
        autoComplete="off"
      />
      <button
        type="submit"
        disabled={busy}
        className="pressable hover-accent flex h-12 items-center justify-center rounded-xl bg-accent font-bold text-bg disabled:opacity-60"
      >
        {t.teams.createSession}
      </button>
    </form>
  );
}
