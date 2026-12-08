"use client";

import Link from "next/link";
import { PageHeader } from "@/components/shell/PageHeader";
import { useI18n } from "@/hooks/useLocale";
import type { RankCandidate } from "@/domain/teams";
import type { TeamDetail, TeamSessionSummary } from "@/server/data/teamsRepository";
import { InviteCard } from "./InviteCard";
import { LeaveButton } from "./LeaveButton";
import { MembersCard } from "./MembersCard";
import { RankingCard } from "./RankingCard";
import { TeamSessionsCard } from "./TeamSessionsCard";

interface TeamScreenProps {
  team: TeamDetail;
  sessions: TeamSessionSummary[];
  ranking: RankCandidate[];
  currentUserId: string;
}

/** Team page container: everything it shows was read on the server for a verified member. */
export function TeamScreen({ team, sessions, ranking, currentUserId }: TeamScreenProps) {
  const { t } = useI18n();
  const labels = [
    team.categoryId ? t.categories[team.categoryId] : null,
    t.teams.sexOptions[team.sex],
    team.role === "leader" ? t.teams.roleLeader : t.teams.roleMember,
  ].filter(Boolean);

  return (
    <>
      <Link href="/equipos" className="link-accent inline-flex min-h-11 items-center self-start text-[13px] font-semibold">
        ← {t.teams.back}
      </Link>
      <PageHeader title={team.name} />
      <p className="m-0 text-[13px] text-muted">{labels.join(" · ")}</p>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4 lg:gap-6">
          <MembersCard team={team} currentUserId={currentUserId} />
          {team.role === "leader" && <InviteCard team={team} />}
        </div>
        <div className="flex flex-col gap-4 lg:gap-6">
          <RankingCard team={team} candidates={ranking} />
          <TeamSessionsCard team={team} sessions={sessions} />
          <LeaveButton team={team} />
        </div>
      </div>
    </>
  );
}
