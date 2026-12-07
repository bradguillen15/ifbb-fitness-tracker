"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, parseLocale, resolveLocale, type Locale } from "@/domain/locale";
import { getDictionary } from "@/i18n";

const listeners = new Set<() => void>();
/** Holds the choice when storage is blocked; cleared whenever storage changes elsewhere. */
let memoryOverride: Locale | null = null;

function readStored(): Locale | null {
  try {
    return parseLocale(localStorage.getItem(LOCALE_STORAGE_KEY));
  } catch {
    return null;
  }
}

function browserLanguages(): readonly string[] {
  if (navigator.languages?.length) return navigator.languages;
  return navigator.language ? [navigator.language] : [];
}

function readLocale(): Locale {
  return resolveLocale(memoryOverride ?? readStored(), browserLanguages());
}

function applyLocale() {
  document.documentElement.setAttribute("lang", readLocale());
}

function onExternalChange() {
  memoryOverride = null;
  notify();
}

function notify() {
  applyLocale();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener("storage", onExternalChange);
    window.addEventListener("languagechange", notify);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", onExternalChange);
      window.removeEventListener("languagechange", notify);
    }
  };
}

export function setLocalePreference(locale: Locale) {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Storage may be blocked; the choice still applies for this page view.
  }
  memoryOverride = locale;
  notify();
}

/** The active language, its dictionary and a setter. The server snapshot is Spanish (static HTML). */
export function useI18n() {
  const locale = useSyncExternalStore(
    subscribe,
    readLocale,
    () => DEFAULT_LOCALE,
  );
  return { locale, t: getDictionary(locale), setLocale: setLocalePreference };
}
