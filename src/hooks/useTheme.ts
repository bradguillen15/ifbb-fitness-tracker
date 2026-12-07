"use client";

import { useSyncExternalStore } from "react";
import { parseThemePreference, THEME_STORAGE_KEY, type ThemePreference } from "@/domain/theme";

const listeners = new Set<() => void>();

function readPreference(): ThemePreference {
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "dark";
  }
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", readPreference());
}

function notify() {
  applyTheme();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", notify);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", notify);
  };
}

export function setThemePreference(preference: ThemePreference) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage may be blocked; the choice still applies for this page view.
  }
  notify();
}

/** The stored theme, which is also the one applied to the page. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, readPreference, () => "dark" as const);
  return { theme, setTheme: setThemePreference };
}
