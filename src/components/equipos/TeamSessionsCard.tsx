"use client";

import Link from "next/link";
import { useState } from "react";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { TextField } from "@/components/ui/TextField";
import { formatDate, todayISO } from "@/domain/dates";
import { MAX_TEAM_NAME_LENGTH } from "@/domain/limits";
import type { CategoryId } from "@/domain/types";
import { useI18n } from "@/hooks/useLocale";
import { createTeamSessionAction, deleteTeamSessionAction } from "@/server/actions/teams";
import type { TeamDetail, TeamSessionSummary } from "@/server/data/teamsRepository";
import { usePerform } from "./usePerform";

const fieldClass = "h-11 rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text font-[inherit]";

/** Team sessions with their attendance; the leader creates and deletes them. */
export function TeamSessionsCard({ team, sessions }: { team: TeamDetail; sessions: TeamSessionSummary[] }) {
  const { t, locale } = useI18n();
  const { perform, busy } = usePerform();
  const [deleting, setDeleting] = useState<TeamSessionSummary | null>(null);
  const isLeader = team.role === "leader";
  const label = (s: TeamSessionSummary) => s.name ?? t.teams.sessionLabel(t.categories[s.categoryId], formatDate(s.date, locale));

  return (
    <section aria-label={t.teams.sessionsTitle} className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-display m-0 text-[18px] font-bold">{t.teams.sessionsTitle}</h2>
      {sessions.length === 0 ? (
        <p className="m-0 text-[14px] text-muted">{t.teams.sessionsEmpty}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {sessions.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b py-1.5"
              style={{ borderBottomColor: "var(--divider-soft)" }}
            >
              <div className="min-w-0 flex-1 py-1">
                <p className="m-0 truncate text-[14px] font-semibold">{label(s)}</p>
                <p className="m-0 text-[12px] text-muted">
                  {s.name ? `${t.categories[s.categoryId]} · ${formatDate(s.date, locale)} · ` : ""}
                  {t.teams.attendees(s.attendeeCount)}
                  {s.attended ? ` · ${t.teams.attended}` : ""}
                </p>
              </div>
              <div className="flex gap-1.5">
                <Link
                  href={`/equipos/${team.id}/sesiones/${s.id}`}
                  aria-label={`${t.teams.openSession}: ${label(s)}`}
                  className="pressable hover-border flex h-11 items-center rounded-[10px] border border-border px-3 text-[13px] font-semibold text-text no-underline"
                >
                  {t.teams.openSession}
                </Link>
                {isLeader && (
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
      {isLeader && <NewTeamSessionForm team={team} />}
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
    </section>
  );
}

function NewTeamSessionForm({ team }: { team: TeamDetail }) {
  const { t } = useI18n();
  const { perform, busy } = usePerform();
  const [date, setDate] = useState(todayISO());
  const [name, setName] = useState("");
  const [category, setCategory] = useState<CategoryId>(team.categoryId ?? "bronce");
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
      () => createTeamSessionAction({ teamId: team.id, date, categoryId: category, name }),
      t.teams.sessionCreated,
    );
    if (result?.ok) setName("");
  };

  return (
    <form onSubmit={submit} noValidate aria-label={t.teams.newSessionTitle} className="mt-2 flex flex-col gap-3 border-t border-border pt-4">
      <h3 className="font-display m-0 text-[16px] font-bold">{t.teams.newSessionTitle}</h3>
      <p className="m-0 text-[12px] text-muted">{t.teams.newSessionHint}</p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="equipo-sesion-fecha" className="text-[12px] text-muted">
          {t.teams.sessionDate}
        </label>
        <input
          id="equipo-sesion-fecha"
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={fieldClass}
        />
        {error && (
          <span role="alert" className="text-[12px] text-negative">
            {error}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] text-muted">{t.teams.sessionCategory}</span>
        <CategoryPills ariaLabel={t.teams.sessionCategory} value={category} onChange={(v) => v !== "all" && setCategory(v)} />
      </div>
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
