"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { canRemoveMember, canSetRole, canTransferLeadership } from "@/domain/teams";
import { useI18n } from "@/hooks/useLocale";
import { removeMemberAction, setMemberRoleAction, transferLeadershipAction } from "@/server/actions/teams";
import type { TeamDetail, TeamMemberView } from "@/server/data/teamsRepository";
import { usePerform } from "./usePerform";

const buttonClass = "pressable hover-border h-11 rounded-[10px] px-3 text-[13px] disabled:opacity-40";

type Pending = { kind: "remove" | "transfer"; member: TeamMemberView } | null;

/**
 * Members of the team. The leader can appoint or dismiss sub-leaders, hand over the leadership and
 * remove anybody; a sub-leader can only remove plain members. The same domain rules the server
 * enforces decide which buttons show.
 */
export function MembersCard({ team, currentUserId }: { team: TeamDetail; currentUserId: string }) {
  const { t } = useI18n();
  const { perform, busy } = usePerform();
  const [pending, setPending] = useState<Pending>(null);

  const confirm = async () => {
    if (!pending) return;
    const { kind, member } = pending;
    setPending(null);
    if (kind === "remove") {
      await perform(
        () => removeMemberAction({ teamId: team.id, userId: member.userId }),
        t.teams.removed(member.name),
      );
    } else {
      await perform(
        () => transferLeadershipAction({ teamId: team.id, userId: member.userId }),
        t.teams.transferred(member.name),
      );
    }
  };

  /** Appointing and dismissing are easy to undo, so they need no confirmation: a toast is enough. */
  const setRole = (member: TeamMemberView, role: "subleader" | "member") =>
    perform(
      () => setMemberRoleAction({ teamId: team.id, userId: member.userId, role }),
      role === "subleader" ? t.teams.madeSubleader(member.name) : t.teams.dismissedSubleader(member.name),
    );

  return (
    <section aria-label={t.teams.membersTitle} className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-display m-0 text-[18px] font-bold">
        {t.teams.membersTitle} · {team.members.length}
      </h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {team.members.map((member) => {
          const isYou = member.userId === currentUserId;
          const canMakeSubleader = !isYou && canSetRole(team.role, member.role, "subleader");
          const canDismiss = !isYou && canSetRole(team.role, member.role, "member");
          const canTransfer = !isYou && canTransferLeadership(team.role, member.role);
          const canRemove = !isYou && canRemoveMember(team.role, member.role);
          return (
            <li
              key={member.userId}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b py-1"
              style={{ borderBottomColor: "var(--divider-soft)" }}
            >
              <div className="min-w-[9rem] flex-1 py-1">
                <p className="m-0 truncate text-[14px] font-semibold">
                  {member.name}
                  {isYou ? t.teams.you : ""}
                </p>
                <p className="m-0 text-[12px] text-muted">{t.teams.roles[member.role]}</p>
              </div>
              {(canMakeSubleader || canDismiss || canTransfer || canRemove) && (
                // Wraps on a phone: up to four 44px buttons under the name.
                <div className="flex flex-wrap gap-1.5">
                  {canMakeSubleader && (
                    <button
                      type="button"
                      aria-label={t.teams.makeSubleaderFor(member.name)}
                      disabled={busy}
                      onClick={() => void setRole(member, "subleader")}
                      className={`${buttonClass} border border-border text-text`}
                    >
                      {t.teams.makeSubleader}
                    </button>
                  )}
                  {canDismiss && (
                    <button
                      type="button"
                      aria-label={t.teams.dismissSubleaderFor(member.name)}
                      disabled={busy}
                      onClick={() => void setRole(member, "member")}
                      className={`${buttonClass} border border-border text-text`}
                    >
                      {t.teams.dismissSubleader}
                    </button>
                  )}
                  {canTransfer && (
                    <button
                      type="button"
                      aria-label={t.teams.transferFor(member.name)}
                      disabled={busy}
                      onClick={() => setPending({ kind: "transfer", member })}
                      className={`${buttonClass} border border-border text-text`}
                    >
                      {t.teams.transfer}
                    </button>
                  )}
                  {canRemove && (
                    <button
                      type="button"
                      aria-label={t.teams.removeFor(member.name)}
                      disabled={busy}
                      onClick={() => setPending({ kind: "remove", member })}
                      className={`${buttonClass} text-negative`}
                    >
                      {t.teams.remove}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={pending !== null}
        title={pending?.kind === "transfer" ? t.teams.transferTitle : t.teams.removeTitle}
        message={
          pending?.kind === "transfer"
            ? t.teams.transferMessage(pending.member.name)
            : t.teams.removeMessage(pending?.member.name ?? "")
        }
        confirmLabel={pending?.kind === "transfer" ? t.teams.transferConfirm : t.teams.removeConfirm}
        onConfirm={() => void confirm()}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}
