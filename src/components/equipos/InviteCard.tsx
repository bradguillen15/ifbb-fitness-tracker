"use client";

import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { formatDate } from "@/domain/dates";
import { useI18n } from "@/hooks/useLocale";
import { createInviteAction, revokeInvitesAction } from "@/server/actions/teams";
import type { TeamDetail } from "@/server/data/teamsRepository";
import { usePerform } from "./usePerform";

const subscribeNothing = () => () => undefined;
const buttonClass = "pressable hover-border h-11 rounded-[10px] border border-border px-3 text-[13px] font-semibold text-text disabled:opacity-40";

/** Leader only: the invite link to share. The invitee still has to accept on the join page. */
export function InviteCard({ team }: { team: TeamDetail }) {
  const { t, locale } = useI18n();
  const { perform, busy } = usePerform();
  // The origin only exists in the browser; the server renders an empty one.
  const origin = useSyncExternalStore(subscribeNothing, () => window.location.origin, () => "");
  const invite = team.invite;
  const link = invite ? `${origin}/equipos/unirse/${invite.code}` : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t.teams.inviteCopied);
    } catch {
      toast.error(t.teams.inviteCopyFailed);
    }
  };

  return (
    <section aria-label={t.teams.inviteTitle} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-display m-0 text-[18px] font-bold">{t.teams.inviteTitle}</h2>
      <p className="m-0 text-[13px] text-muted">{t.teams.inviteIntro}</p>
      {invite ? (
        <>
          <input
            readOnly
            aria-label={t.teams.inviteLink}
            value={link}
            onFocus={(e) => e.currentTarget.select()}
            className="h-11 min-w-0 rounded-[10px] border border-border bg-bg px-3 text-[13px] text-text font-[inherit]"
          />
          {invite.expiresAt !== null && (
            <p className="m-0 text-[12px] text-muted">
              {t.teams.inviteExpires(formatDate(new Date(invite.expiresAt).toISOString().slice(0, 10), locale))}
            </p>
          )}
        </>
      ) : (
        <p className="m-0 text-[14px] text-muted">{t.teams.inviteNone}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {invite && (
          <button type="button" disabled={!link} onClick={() => void copy()} className={buttonClass}>
            {t.teams.inviteCopy}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => void perform(() => createInviteAction({ teamId: team.id }), null)}
          className={buttonClass}
        >
          {invite ? t.teams.inviteRegenerate : t.teams.inviteCreate}
        </button>
        {invite && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void perform(() => revokeInvitesAction({ teamId: team.id }), t.teams.inviteRevoked)}
            className={`${buttonClass} text-negative`}
          >
            {t.teams.inviteRevoke}
          </button>
        )}
      </div>
    </section>
  );
}
