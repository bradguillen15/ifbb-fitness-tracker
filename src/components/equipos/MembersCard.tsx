"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { canRemoveMember, canSetRole, canTransferLeadership } from "@/domain/teams";
import { useI18n } from "@/hooks/useLocale";
import { removeMemberAction, setMemberRoleAction, transferLeadershipAction } from "@/server/actions/teams";
import type { TeamDetail, TeamMemberView } from "@/server/data/teamsRepository";
import { MemberActionsMenu, type MemberMenuItem } from "./MemberActionsMenu";
import { RoleIcon } from "./RoleIcon";
import { usePerform } from "./usePerform";

type ActionKind = "makeSubleader" | "dismissSubleader" | "transfer" | "remove";

/**
 * Members of the team. The leader can appoint or dismiss sub-leaders, hand over the leadership and
 * remove anybody; a sub-leader can only remove plain members. The actions live in a "⋯" menu per
 * member because they are rare, and each one asks for confirmation. The same domain rules the
 * server enforces decide which actions show.
 */
export function MembersCard({ team, currentUserId }: { team: TeamDetail; currentUserId: string }) {
  const { t } = useI18n();
  const { perform, busy } = usePerform();
  const [pending, setPending] = useState<{ kind: ActionKind; member: TeamMemberView } | null>(null);

  const copy = {
    makeSubleader: {
      label: t.teams.makeSubleader,
      title: t.teams.makeSubleaderTitle,
      message: t.teams.makeSubleaderMessage,
      confirm: t.teams.makeSubleaderConfirm,
    },
    dismissSubleader: {
      label: t.teams.dismissSubleader,
      title: t.teams.dismissSubleaderTitle,
      message: t.teams.dismissSubleaderMessage,
      confirm: t.teams.dismissSubleaderConfirm,
    },
    transfer: {
      label: t.teams.transfer,
      title: t.teams.transferTitle,
      message: t.teams.transferMessage,
      confirm: t.teams.transferConfirm,
    },
    remove: {
      label: t.teams.remove,
      title: t.teams.removeTitle,
      message: t.teams.removeMessage,
      confirm: t.teams.removeConfirm,
    },
  } satisfies Record<ActionKind, { label: string; title: string; message: (name: string) => string; confirm: string }>;

  const run = (kind: ActionKind, member: TeamMemberView) => {
    const ids = { teamId: team.id, userId: member.userId };
    switch (kind) {
      case "makeSubleader":
        return perform(() => setMemberRoleAction({ ...ids, role: "subleader" }), t.teams.madeSubleader(member.name));
      case "dismissSubleader":
        return perform(() => setMemberRoleAction({ ...ids, role: "member" }), t.teams.dismissedSubleader(member.name));
      case "transfer":
        return perform(() => transferLeadershipAction(ids), t.teams.transferred(member.name));
      case "remove":
        return perform(() => removeMemberAction(ids), t.teams.removed(member.name));
    }
  };

  const confirm = () => {
    if (!pending) return;
    setPending(null);
    void run(pending.kind, pending.member);
  };

  return (
    <section aria-label={t.teams.membersTitle} className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-display m-0 text-[18px] font-bold tracking-[-0.02em]">
        {t.teams.membersTitle} · {team.members.length}
      </h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {team.members.map((member) => {
          const isYou = member.userId === currentUserId;
          const allowed: Record<ActionKind, boolean> = {
            makeSubleader: !isYou && canSetRole(team.role, member.role, "subleader"),
            dismissSubleader: !isYou && canSetRole(team.role, member.role, "member"),
            transfer: !isYou && canTransferLeadership(team.role, member.role),
            remove: !isYou && canRemoveMember(team.role, member.role),
          };
          const items: MemberMenuItem[] = (Object.keys(allowed) as ActionKind[])
            .filter((kind) => allowed[kind])
            .map((kind) => ({
              key: kind,
              label: copy[kind].label,
              danger: kind === "remove",
              onSelect: () => setPending({ kind, member }),
            }));
          return (
            <li
              key={member.userId}
              className="flex min-h-12 items-center justify-between gap-3 border-b py-1"
              style={{ borderBottomColor: "var(--divider-soft)" }}
            >
              <p className="m-0 flex min-w-0 flex-1 items-center gap-1.5 text-[14px] font-semibold">
                <span className="truncate">
                  {member.name}
                  {isYou ? t.teams.you : ""}
                </span>
                <RoleIcon role={member.role} />
              </p>
              {items.length > 0 && (
                <MemberActionsMenu label={t.teams.actionsFor(member.name)} items={items} disabled={busy} />
              )}
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={pending !== null}
        title={pending ? copy[pending.kind].title : ""}
        message={pending ? copy[pending.kind].message(pending.member.name) : ""}
        confirmLabel={pending ? copy[pending.kind].confirm : ""}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}
