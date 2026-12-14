"use client";

import { useState } from "react";
import { TextField } from "@/components/ui/TextField";
import { formatDate } from "@/domain/dates";
import { useI18n } from "@/hooks/useLocale";
import { cancelInvitationAction, inviteMemberAction } from "@/server/actions/teams";
import type { TeamDetail } from "@/server/data/teamsRepository";
import { usePerform } from "./usePerform";

/**
 * Leader and sub-leaders: invite someone by the exact email of their account, and see or cancel
 * pending invitations (name and date; the email typed here is never shown back).
 */
export function InviteCard({ team }: { team: TeamDetail }) {
  const { t, locale } = useI18n();
  const { perform, busy } = usePerform();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!email.trim()) {
      setError(t.teams.errorEmail);
      return;
    }
    setError(null);
    const result = await perform(
      () => inviteMemberAction({ teamId: team.id, email }),
      t.teams.inviteSent(email.trim()),
    );
    if (result?.ok) setEmail("");
  };

  return (
    <section aria-label={t.teams.inviteTitle} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-display m-0 text-[18px] font-bold tracking-[-0.02em]">{t.teams.inviteTitle}</h2>
      <p className="m-0 max-w-[65ch] text-[13px] text-muted">{t.teams.inviteIntro}</p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <TextField
          id="equipo-invitar-correo"
          label={t.teams.inviteEmail}
          type="email"
          inputMode="email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error ?? undefined}
        />
        <button
          type="submit"
          disabled={busy}
          className="pressable hover-accent flex h-12 items-center justify-center rounded-xl bg-accent font-bold text-bg disabled:opacity-60"
        >
          {t.teams.inviteSend}
        </button>
      </form>
      <div className="flex flex-col gap-1.5">
        <h3 className="font-display m-0 text-[14px] font-bold text-muted">
          {t.teams.invitationsPending} · {team.invitations.length}
        </h3>
        {team.invitations.length === 0 ? (
          <p className="m-0 text-[13px] text-muted">{t.teams.invitationsNone}</p>
        ) : (
          <ul aria-label={t.teams.invitationsPending} className="m-0 flex list-none flex-col p-0">
            {team.invitations.map((invitation) => (
              <li
                key={invitation.userId}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b py-1"
                style={{ borderBottomColor: "var(--divider-soft)" }}
              >
                <div className="min-w-0 flex-1 py-1">
                  <p className="m-0 truncate text-[14px] font-semibold">{invitation.name}</p>
                  <p className="m-0 truncate text-[12px] text-muted">
                    {formatDate(new Date(invitation.invitedAt).toISOString().slice(0, 10), locale)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={t.teams.cancelInvitationFor(invitation.name)}
                  disabled={busy}
                  onClick={() =>
                    void perform(
                      () => cancelInvitationAction({ teamId: team.id, userId: invitation.userId }),
                      t.teams.invitationCancelled,
                    )
                  }
                  className="pressable hover-border h-11 rounded-[10px] px-3 text-[13px] text-negative disabled:opacity-40"
                >
                  {t.teams.cancelInvitation}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
