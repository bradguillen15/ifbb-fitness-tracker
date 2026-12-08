"use client";

import Link from "next/link";
import { PageHeader } from "@/components/shell/PageHeader";
import { useI18n } from "@/hooks/useLocale";
import { acceptInviteAction } from "@/server/actions/teams";
import type { InvitePreview } from "@/server/data/teamsRepository";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import type { TeamErrorCode } from "@/server/teams/result";

interface JoinScreenProps {
  code: string;
  /** What the server found: the invite, or why there is none. */
  preview: { ok: true; data: InvitePreview } | { ok: false; error: TeamErrorCode };
}

/** The invitee sees who invited them and must accept explicitly. */
export function JoinScreen({ code, preview }: JoinScreenProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const accept = async () => {
    setBusy(true);
    try {
      const result = await acceptInviteAction({ code });
      if (!result.ok) {
        toast.error(t.teams.errors[result.error]);
        router.refresh();
        return;
      }
      toast.success(t.teams.joined);
      router.push(`/equipos/${result.data.teamId}`);
    } catch {
      toast.error(t.teams.saveFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={t.teams.joinTitle} />
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:max-w-[480px]">
        {preview.ok ? (
          <>
            <h2 className="font-display m-0 text-[18px] font-bold">{preview.data.teamName}</h2>
            <p className="m-0 text-[14px]">{t.teams.joinInvited(preview.data.teamName, preview.data.leaderName)}</p>
            {preview.data.alreadyMember ? (
              <>
                <p className="m-0 text-[14px] text-muted">{t.teams.joinAlready}</p>
                <Link
                  href={`/equipos/${preview.data.teamId}`}
                  className="pressable hover-accent flex h-12 items-center justify-center rounded-xl bg-accent font-bold text-bg no-underline"
                >
                  {t.teams.joinOpenTeam}
                </Link>
              </>
            ) : (
              <>
                <p className="m-0 text-[13px] text-muted">{t.teams.joinMembers(preview.data.memberCount)}</p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void accept()}
                  className="pressable hover-accent flex h-12 items-center justify-center rounded-xl bg-accent font-bold text-bg disabled:opacity-60"
                >
                  {busy ? t.teams.joining : t.teams.joinAccept}
                </button>
              </>
            )}
          </>
        ) : (
          <p role="alert" className="m-0 text-[14px]">
            {preview.error === "rate_limited" ? t.teams.errors.rate_limited : t.teams.joinInvalid}
          </p>
        )}
      </section>
    </>
  );
}
