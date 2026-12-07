"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useLocale";

export function GuestBanner({ className = "" }: { className?: string }) {
  const auth = useAuth();
  const { t } = useI18n();
  // Signed-in data lives in the database, so the browser-only warning does not apply.
  if (auth.status !== "guest") return null;

  return (
    <div
      role="status"
      className={`flex items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-[12px] text-muted lg:px-4 lg:text-[13px] ${className}`}
    >
      <span className="flex-1">
        {t.guest.banner}
      </span>
      <Link
        href="/registro"
        className="pressable inline-flex min-h-11 items-center font-semibold text-text no-underline"
      >
        {t.guest.createAccount}
      </Link>
    </div>
  );
}
