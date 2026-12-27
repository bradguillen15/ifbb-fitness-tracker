"use client";

import { useSyncExternalStore } from "react";
import { todayISO } from "@/domain/dates";

const CHECK_MS = 60_000;

function subscribe(listener: () => void): () => void {
  const timer = setInterval(listener, CHECK_MS);
  // A phone suspends timers in the background: check again as soon as the app is back.
  document.addEventListener("visibilitychange", listener);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", listener);
  };
}

const getToday = () => todayISO();

/** Today as YYYY-MM-DD, updated when the day changes while the screen stays open. */
export function useToday(): string {
  return useSyncExternalStore(subscribe, getToday, getToday);
}
