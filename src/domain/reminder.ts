import { daysSince } from "./dates";
import type { AppData } from "@/domain/types";

export const EXPORT_REMINDER_DAYS = 14;

export type ExportReminder = "never" | "stale" | null;

/**
 * RF-27: remind the athlete to export when there is something to lose and
 * the last export is missing or older than 14 days.
 */
export function exportReminder(data: AppData, now: Date = new Date()): ExportReminder {
  if (data.sessions.length === 0) return null;
  if (!data.lastExportedAt) return "never";
  return daysSince(data.lastExportedAt, now) > EXPORT_REMINDER_DAYS ? "stale" : null;
}
