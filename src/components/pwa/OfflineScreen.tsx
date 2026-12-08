"use client";

import { useI18n } from "@/hooks/useLocale";

/** Shown by the service worker when a navigation fails without a connection. */
export function OfflineScreen() {
  const { t } = useI18n();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <h1 className="font-display m-0 text-[24px] font-bold lg:text-[30px]">{t.offline.title}</h1>
      <p className="m-0 max-w-[40ch] text-[14px] text-muted lg:text-[15px]">{t.offline.message}</p>
      <p className="m-0 max-w-[40ch] text-[13px] text-muted">{t.offline.guestNote}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="pressable hover-border min-h-11 rounded-xl border border-border bg-surface px-5 font-semibold text-text"
      >
        {t.offline.retry}
      </button>
    </div>
  );
}
