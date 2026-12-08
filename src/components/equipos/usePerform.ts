"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useI18n } from "@/hooks/useLocale";
import type { TeamResult } from "@/server/teams/result";

/**
 * Runs one team Server Action, shows its outcome as a toast and refreshes the server data.
 * Expected failures come back as codes and are explained; anything thrown shows a generic message.
 */
export function usePerform() {
  const router = useRouter();
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);

  async function perform<T>(
    task: () => Promise<TeamResult<T>>,
    success: string | ((data: T) => string) | null,
  ): Promise<TeamResult<T> | null> {
    setBusy(true);
    try {
      const result = await task();
      if (!result.ok) {
        toast.error(t.teams.errors[result.error]);
        // Stale data (a removed member, a revoked link) is the usual cause: show the fresh state.
        if (result.error !== "invalid") router.refresh();
        return result;
      }
      if (success) toast.success(typeof success === "function" ? success(result.data) : success);
      router.refresh();
      return result;
    } catch {
      toast.error(t.teams.saveFailed);
      return null;
    } finally {
      setBusy(false);
    }
  }

  return { perform, busy };
}
