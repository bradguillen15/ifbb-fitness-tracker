"use client";

import { useEffect, useState } from "react";
import { listMySessionTeamLinksAction } from "@/server/actions/teams";
import type { SessionTeamLink } from "@/server/data/teamsRepository";

/**
 * Where each of my sessions was linked (team and team session), keyed by session id, for the
 * read-only label in my history. Guests have no teams, so nothing is requested for them. A failed
 * lookup just shows no labels.
 */
export function useSessionTeamLinks(enabled: boolean): Map<string, SessionTeamLink> {
  const [links, setLinks] = useState<Map<string, SessionTeamLink>>(new Map());

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    listMySessionTeamLinksAction()
      .then((result) => {
        if (current && result.ok) setLinks(new Map(result.data.map((link) => [link.sessionId, link])));
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [enabled]);

  return enabled ? links : new Map();
}
