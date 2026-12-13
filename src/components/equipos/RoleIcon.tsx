"use client";

import type { TeamRole } from "@/domain/teams";
import { useI18n } from "@/hooks/useLocale";

/**
 * A small icon for the roles that manage the team: a crown for the leader and a shield for a
 * sub-leader. Plain members get nothing, which keeps the lists quiet. The role name is the
 * accessible label and the hover tooltip.
 */
export function RoleIcon({ role }: { role: TeamRole }) {
  const { t } = useI18n();
  if (role === "member") return null;
  const label = t.teams.roles[role];
  return (
    <span role="img" aria-label={label} title={label} className="inline-flex flex-none align-[-2px]">
      {role === "leader" ? (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="text-accent">
          <path
            d="M2 5.5 5 8l3-4.5L11 8l3-2.5-1.2 7H3.2L2 5.5Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="text-muted">
          <path
            d="M8 1.75 13 3.5v4c0 3.1-2.1 5.6-5 6.75C5.1 13.1 3 10.6 3 7.5v-4l5-1.75Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  );
}
