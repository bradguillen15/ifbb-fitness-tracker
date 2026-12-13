"use client";

import { useRouter } from "next/navigation";
import { useI18n } from "@/hooks/useLocale";
import { refreshPendingInvitations } from "@/hooks/usePendingInvitations";
import { acceptInvitationAction, declineInvitationAction } from "@/server/actions/teams";
import type { MyInvitation } from "@/server/data/teamsRepository";
import { usePerform } from "./usePerform";

/** Pending invitations of the signed-in user, at the top of the teams page: accept or decline each one. */
export function InvitationsCard({ invitations }: { invitations: MyInvitation[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const { perform, busy } = usePerform();

  const accept = async (invitation: MyInvitation) => {
    const result = await perform(() => acceptInvitationAction({ teamId: invitation.teamId }), t.teams.joined);
    void refreshPendingInvitations();
    if (result?.ok) router.push(`/equipos/${invitation.teamId}`);
  };

  const decline = async (invitation: MyInvitation) => {
    await perform(() => declineInvitationAction({ teamId: invitation.teamId }), t.teams.invitationDeclined);
    void refreshPendingInvitations();
  };

  return (
    <section
      aria-label={t.teams.invitationsTitle}
      className="flex flex-col gap-2.5 rounded-2xl border border-accent bg-surface p-4"
    >
      <h2 className="font-display m-0 text-[18px] font-bold">
        {t.teams.invitationsTitle} · {invitations.length}
      </h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {invitations.map((invitation) => (
          <li
            key={invitation.teamId}
            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b py-2"
            style={{ borderBottomColor: "var(--divider-soft)" }}
          >
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-[15px] font-semibold">{invitation.teamName}</p>
              <p className="m-0 text-[12px] text-muted">{t.teams.invitedBy(invitation.inviterName)}</p>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                aria-label={t.teams.acceptFor(invitation.teamName)}
                disabled={busy}
                onClick={() => void accept(invitation)}
                className="pressable hover-accent h-11 rounded-[10px] bg-accent px-4 text-[13px] font-bold text-bg disabled:opacity-60"
              >
                {t.teams.accept}
              </button>
              <button
                type="button"
                aria-label={t.teams.declineFor(invitation.teamName)}
                disabled={busy}
                onClick={() => void decline(invitation)}
                className="pressable hover-border h-11 rounded-[10px] border border-border px-4 text-[13px] font-semibold text-text disabled:opacity-60"
              >
                {t.teams.decline}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
