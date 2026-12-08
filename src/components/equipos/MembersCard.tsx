"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useI18n } from "@/hooks/useLocale";
import { removeMemberAction, transferLeadershipAction } from "@/server/actions/teams";
import type { TeamDetail, TeamMemberView } from "@/server/data/teamsRepository";
import { usePerform } from "./usePerform";

const buttonClass = "pressable hover-border h-11 rounded-[10px] px-3 text-[13px] disabled:opacity-40";

type Pending = { kind: "remove" | "transfer"; member: TeamMemberView } | null;

/** Members of the team; the leader can remove them or hand over the leadership. */
export function MembersCard({ team, currentUserId }: { team: TeamDetail; currentUserId: string }) {
  const { t } = useI18n();
  const { perform, busy } = usePerform();
  const [pending, setPending] = useState<Pending>(null);
  const isLeader = team.role === "leader";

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

  return (
    <section aria-label={t.teams.membersTitle} className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-display m-0 text-[18px] font-bold">
        {t.teams.membersTitle} · {team.members.length}
      </h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {team.members.map((member) => {
          const isYou = member.userId === currentUserId;
          return (
            <li
              key={member.userId}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b py-1"
              style={{ borderBottomColor: "var(--divider-soft)" }}
            >
              <div className="min-w-0 flex-1 py-1">
                <p className="m-0 truncate text-[14px] font-semibold">
                  {member.name}
                  {isYou ? t.teams.you : ""}
                </p>
                <p className="m-0 text-[12px] text-muted">
                  {member.role === "leader" ? t.teams.roleLeader : t.teams.roleMember}
                </p>
              </div>
              {isLeader && !isYou && (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    aria-label={t.teams.transferFor(member.name)}
                    disabled={busy}
                    onClick={() => setPending({ kind: "transfer", member })}
                    className={`${buttonClass} border border-border text-text`}
                  >
                    {t.teams.transfer}
                  </button>
                  <button
                    type="button"
                    aria-label={t.teams.removeFor(member.name)}
                    disabled={busy}
                    onClick={() => setPending({ kind: "remove", member })}
                    className={`${buttonClass} text-negative`}
                  >
                    {t.teams.remove}
                  </button>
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
