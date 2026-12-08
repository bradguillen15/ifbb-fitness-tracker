"use client";

import Link from "next/link";
import { PageHeader } from "@/components/shell/PageHeader";
import { useI18n } from "@/hooks/useLocale";

/** Teams need an account: guests only get a way to create one or sign in. */
export function TeamsGuestPrompt({ joining = false }: { joining?: boolean }) {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t.teams.title} />
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
        <h2 className="font-display m-0 text-[18px] font-bold">{t.teams.guestTitle}</h2>
        <p className="m-0 text-[14px] text-muted">{joining ? t.teams.joinSignIn : t.teams.guestBody}</p>
        <div className="flex gap-2.5">
          <Link
            href="/registro"
            className="pressable hover-accent flex h-12 flex-1 items-center justify-center rounded-xl bg-accent font-bold text-bg no-underline"
          >
            {t.nav.createAccount}
          </Link>
          <Link
            href="/ingresar"
            className="pressable hover-border flex h-12 flex-1 items-center justify-center rounded-xl border border-border font-semibold text-text no-underline"
          >
            {t.nav.signIn}
          </Link>
        </div>
      </section>
    </>
  );
}
