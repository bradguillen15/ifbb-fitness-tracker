"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "@/hooks/useLocale";

export const IOS_HINT_DISMISSED_KEY = "ifbb:ios-install-hint-dismissed";

const listeners = new Set<() => void>();
const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
};

/** True on iOS Safari (including iPadOS, which reports as a Mac with touch) outside standalone mode. */
export function shouldShowIosHint(nav: {
  userAgent: string;
  maxTouchPoints: number;
  standalone?: boolean;
}, displayModeStandalone: boolean): boolean {
  const ua = nav.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  // Other iOS browsers (Chrome, Firefox, Edge) cannot add to the home screen the same way.
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  const standalone = nav.standalone === true || displayModeStandalone;
  return isIos && isSafari && !standalone;
}

function readVisible(): boolean {
  try {
    if (localStorage.getItem(IOS_HINT_DISMISSED_KEY) === "1") return false;
  } catch {
    // Blocked storage: show the hint; dismissal then only lasts for this page load.
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  return shouldShowIosHint(nav, window.matchMedia("(display-mode: standalone)").matches);
}

let dismissedInMemory = false;

export function IosInstallHint() {
  const { t } = useI18n();
  const visible = useSyncExternalStore(
    subscribe,
    () => !dismissedInMemory && readVisible(),
    () => false,
  );
  if (!visible) return null;

  const dismiss = () => {
    dismissedInMemory = true;
    try {
      localStorage.setItem(IOS_HINT_DISMISSED_KEY, "1");
    } catch {
      // Ignore: the in-memory flag still hides it for this session.
    }
    listeners.forEach((l) => l());
  };

  return (
    <div
      role="status"
      className="banner-in fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-[480px] items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-[13px] text-text shadow-lg"
    >
      <span className="flex-1">{t.install.iosHint}</span>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t.install.dismiss}
        className="pressable flex size-11 shrink-0 items-center justify-center rounded-xl text-muted"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
