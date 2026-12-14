"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/shell/PageHeader";
import { useI18n } from "@/hooks/useLocale";
import { canManageTeam, type RankCandidate } from "@/domain/teams";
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

const TABS = ["members", "ranking", "sessions"] as const;
type TeamTab = (typeof TABS)[number];

/** Team page container: everything it shows was read on the server for a verified member. */
export function TeamScreen({ team, sessions, ranking, currentUserId }: TeamScreenProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<TeamTab>("members");
  const canManage = canManageTeam(team.role);
  const labels = t.teams.tabs;

  const onTabKey = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next =
      event.key === "ArrowRight" ? index + 1 : event.key === "ArrowLeft" ? index - 1 : event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    const id = TABS[(next + TABS.length) % TABS.length];
    setTab(id);
    document.getElementById(tabDomId(id))?.focus();
  };

  return (
    <>
      <Link href="/equipos" className="link-accent inline-flex min-h-11 items-center self-start text-[13px] font-semibold">
        ← {t.teams.back}
      </Link>
      <PageHeader title={team.name} />
      <div role="tablist" aria-label={t.teams.tabsLabel} className="grid grid-cols-3 gap-1 rounded-2xl border border-border bg-surface p-1">
        {TABS.map((id, index) => {
          const selected = tab === id;
          return (
            <button
              key={id}
              id={tabDomId(id)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelDomId(id)}
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(event) => onTabKey(event, index)}
              className={`pressable h-11 truncate rounded-xl px-2 text-[13px] font-semibold select-none touch-manipulation ${
                selected ? "bg-text text-bg" : "hover-surface text-muted"
              }`}
            >
              {labels[id]}
            </button>
          );
        })}
      </div>
      {tab === "members" && (
        <div role="tabpanel" id={panelDomId("members")} aria-labelledby={tabDomId("members")} className="flex flex-col gap-4 lg:gap-6">
          <div className={canManage ? "grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6" : "flex flex-col gap-4 lg:gap-6"}>
            <MembersCard team={team} currentUserId={currentUserId} />
            {canManage && <InviteCard team={team} />}
          </div>
          <div className="w-full sm:max-w-sm">
            <LeaveButton team={team} />
          </div>
        </div>
      )}
      {tab === "ranking" && (
        <div role="tabpanel" id={panelDomId("ranking")} aria-labelledby={tabDomId("ranking")} className="lg:max-w-[640px]">
          <RankingCard candidates={ranking} />
        </div>
      )}
      {tab === "sessions" && (
        <div role="tabpanel" id={panelDomId("sessions")} aria-labelledby={tabDomId("sessions")} className="lg:max-w-[640px]">
          <TeamSessionsCard team={team} sessions={sessions} />
        </div>
      )}
    </>
  );
}

function tabDomId(id: TeamTab): string {
  return `equipo-tab-${id}`;
}

function panelDomId(id: TeamTab): string {
  return `equipo-panel-${id}`;
}
