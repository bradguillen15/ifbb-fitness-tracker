"use client";

import { useEffect, useState } from "react";
import { listLinkableTeamSessionsAction } from "@/server/actions/teams";
import type { LinkableTeamSession } from "@/server/data/teamsRepository";

export interface TeamSessionChoices {
  /** The caller belongs to at least one team, even when this date has no team session. */
  hasTeams: boolean;
  options: LinkableTeamSession[];
}

const NONE: TeamSessionChoices = { hasTeams: false, options: [] };

/**
 * Team sessions of my teams that a session on this date could join, for the session form. Nothing
 * is requested when `enabled` is false (guests). A failed lookup shows no options.
 */
export function useLinkableTeamSessions(enabled: boolean, date: string): TeamSessionChoices {
  const [loaded, setLoaded] = useState<(TeamSessionChoices & { date: string }) | null>(null);

  useEffect(() => {
    if (!enabled || !date) return;
    let current = true;
    listLinkableTeamSessionsAction({ date })
      .then((result) =>
        current &&
        setLoaded({
          date,
          hasTeams: result.ok ? result.data.hasTeams : false,
          options: result.ok ? result.data.sessions : [],
        }),
      )
      .catch(() => current && setLoaded({ date, ...NONE }));
    return () => {
      current = false;
    };
  }, [enabled, date]);

  // Stale answers (another date) never show.
  return enabled && loaded?.date === date ? loaded : NONE;
}
