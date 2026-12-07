"use client";

import { useSyncExternalStore } from "react";
import {
  parseThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
} from "@/domain/theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();

function readPreference(): ThemePreference {
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

function applyTheme() {
  const theme = resolveTheme(readPreference(), window.matchMedia(DARK_QUERY).matches);
  document.documentElement.setAttribute("data-theme", theme);
}

function notify() {
  applyTheme();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = window.matchMedia(DARK_QUERY);
  if (listeners.size === 1) {
    media.addEventListener("change", notify);
    window.addEventListener("storage", notify);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      media.removeEventListener("change", notify);
      window.removeEventListener("storage", notify);
    }
  };
}

function readResolved(): ResolvedTheme {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

export function setThemePreference(preference: ThemePreference) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage may be blocked; the choice still applies for this page view.
  }
  notify();
}

/** The stored preference and the theme currently applied to the page. */
export function useTheme() {
  const preference = useSyncExternalStore(subscribe, readPreference, () => "system" as const);
  const resolved = useSyncExternalStore(subscribe, readResolved, () => "dark" as const);
  return { preference, resolved, setPreference: setThemePreference };
}
