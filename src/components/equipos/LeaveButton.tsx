"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { leaveOutcome } from "@/domain/teams";
import { useI18n } from "@/hooks/useLocale";
import { leaveTeamAction } from "@/server/actions/teams";
import type { TeamDetail } from "@/server/data/teamsRepository";
import { usePerform } from "./usePerform";

/** Members leave freely; the leader has to hand over the leadership first, unless they are alone. */
export function LeaveButton({ team }: { team: TeamDetail }) {
  const { t } = useI18n();
  const router = useRouter();
  const { perform, busy } = usePerform();
  const [open, setOpen] = useState(false);
  const outcome = leaveOutcome(team.role, team.members.length);

  const leave = async () => {
    setOpen(false);
    const result = await perform(
      () => leaveTeamAction({ teamId: team.id }),
      (data) => (data.deleted ? t.teams.teamDeleted : t.teams.left),
    );
    if (result?.ok) router.push("/equipos");
  };

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={busy || outcome === "transfer_first"}
        onClick={() => setOpen(true)}
        className="pressable hover-border h-12 w-full rounded-xl border border-border px-5 font-semibold text-negative select-none touch-manipulation disabled:opacity-40"
      >
        {t.teams.leave}
      </button>
      {outcome === "transfer_first" && <p className="m-0 text-[12px] text-muted">{t.teams.leaveLeaderHint}</p>}
      <ConfirmDialog
        open={open}
        title={t.teams.leaveTitle}
        message={outcome === "delete_team" ? t.teams.leaveAloneMessage : t.teams.leaveMessage}
        confirmLabel={t.teams.leaveConfirm}
        onConfirm={() => void leave()}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}
