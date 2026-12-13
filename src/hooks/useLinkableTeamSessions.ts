"use client";

import { useEffect, useState } from "react";
import { listLinkableTeamSessionsAction } from "@/server/actions/teams";
import type { LinkableTeamSession } from "@/server/data/teamsRepository";

/**
 * Team sessions of my teams that a session on this date could join, for the session form. Nothing
 * is requested when `enabled` is false (guests, edits). A failed lookup shows no options.
 */
export function useLinkableTeamSessions(enabled: boolean, date: string): LinkableTeamSession[] {
  const [loaded, setLoaded] = useState<{ date: string; options: LinkableTeamSession[] } | null>(null);

  useEffect(() => {
    if (!enabled || !date) return;
    let current = true;
    listLinkableTeamSessionsAction({ date })
      .then((result) => current && setLoaded({ date, options: result.ok ? result.data : [] }))
      .catch(() => current && setLoaded({ date, options: [] }));
    return () => {
      current = false;
    };
  }, [enabled, date]);

  // Stale answers (another date) never show.
  return enabled && loaded?.date === date ? loaded.options : [];
}
