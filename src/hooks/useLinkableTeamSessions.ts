"use client";

import { useEffect, useState } from "react";
import type { CategoryId } from "@/domain/types";
import { listLinkableTeamSessionsAction } from "@/server/actions/teams";
import type { LinkableTeamSession } from "@/server/data/teamsRepository";

/**
 * Team sessions of my teams that a session on this date and category could join, for the session
 * form. Nothing is requested when `enabled` is false (guests, edits). A failed lookup shows no options.
 */
export function useLinkableTeamSessions(enabled: boolean, date: string, categoryId: CategoryId): LinkableTeamSession[] {
  const key = `${date}|${categoryId}`;
  const [loaded, setLoaded] = useState<{ key: string; options: LinkableTeamSession[] } | null>(null);

  useEffect(() => {
    if (!enabled || !date) return;
    let current = true;
    listLinkableTeamSessionsAction({ date, categoryId })
      .then((result) => current && setLoaded({ key, options: result.ok ? result.data : [] }))
      .catch(() => current && setLoaded({ key, options: [] }));
    return () => {
      current = false;
    };
  }, [enabled, date, categoryId, key]);

  // Stale answers (another date or category) never show.
  return enabled && loaded?.key === key ? loaded.options : [];
}
