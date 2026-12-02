import type { AppData, Session } from "@/domain/types";
import { summarizeResults } from "@/domain/session";
import {
  EXPORT_APP_ID,
  EXPORT_VERSION,
  exportFileSchema,
} from "./schema";

export interface ExportFile {
  app: typeof EXPORT_APP_ID;
  version: typeof EXPORT_VERSION;
  exportedAt: string;
  profile: AppData["profile"];
  sessions: Session[];
}

export function buildExportFile(data: AppData, now: Date = new Date()): ExportFile {
  return {
    app: EXPORT_APP_ID,
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    profile: data.profile,
    sessions: data.sessions,
  };
}

export function exportFileName(now: Date = new Date()): string {
  return `fitness-challenge-${now.toISOString().slice(0, 10)}.json`;
}

export interface ImportSummary {
  sessionCount: number;
  firstDate: string | null;
  lastDate: string | null;
  profileName: string | null;
  exportedAt: string;
}

export type ImportResult =
  | { ok: true; file: ExportFile; summary: ImportSummary }
  | { ok: false; error: string };

/** Totals are derived data: recompute them so a hand-edited file cannot lie. */
function normalizeSession(session: Session): Session {
  const { totalReps, complete } = summarizeResults(session.results);
  return { ...session, totalReps, complete };
}

export function parseImport(text: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "El archivo no es un JSON válido." };
  }

  if (
    typeof raw !== "object" ||
    raw === null ||
    (raw as { app?: unknown }).app !== EXPORT_APP_ID
  ) {
    return {
      ok: false,
      error: "Este archivo no fue exportado desde Fitness Challenge Tracker.",
    };
  }

  const version = (raw as { version?: unknown }).version;
  if (version !== EXPORT_VERSION) {
    return {
      ok: false,
      error: `Versión de archivo no compatible (${String(version)}). Se esperaba la versión ${EXPORT_VERSION}.`,
    };
  }

  const parsed = exportFileSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue.path.length ? ` (${issue.path.join(".")})` : "";
    return {
      ok: false,
      error: `El archivo tiene datos inválidos${where}: ${issue.message}.`,
    };
  }

  const ids = new Set<string>();
  for (const s of parsed.data.sessions) {
    if (ids.has(s.id)) {
      return { ok: false, error: "El archivo tiene sesiones duplicadas." };
    }
    ids.add(s.id);
  }

  const sessions = parsed.data.sessions.map(normalizeSession);
  const dates = sessions.map((s) => s.date).sort();
  const file: ExportFile = { ...parsed.data, sessions };
  return {
    ok: true,
    file,
    summary: {
      sessionCount: sessions.length,
      firstDate: dates[0] ?? null,
      lastDate: dates[dates.length - 1] ?? null,
      profileName: file.profile?.name || null,
      exportedAt: file.exportedAt,
    },
  };
}
