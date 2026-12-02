import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, lte, desc } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { Db } from "@/db/client";
import { exercises, sessions, stationResults, users, weightEntries } from "@/db/schema";
import type { Repository } from "@/data/repository";
import { summarizeResults } from "@/domain/session";
import {
  EMPTY_APP_DATA,
  type AppData,
  type BodyWeightEntry,
  type CategoryId,
  type Profile,
  type Session,
} from "@/domain/types";

/** Rows are inserted in chunks to stay far below SQLite's bound-variable limit. */
const CHUNK = 50;

export class NotFoundError extends Error {
  constructor(what = "Record") {
    super(`${what} not found`);
    this.name = "NotFoundError";
  }
}

export class InvalidDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidDataError";
  }
}

export interface GuestUpload {
  sessions: Session[];
  bodyWeights: BodyWeightEntry[];
}

export interface GuestUploadResult {
  inserted: number;
  skipped: number;
}

function chunks<T>(items: readonly T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function runBatch(db: Db, statements: BatchItem<"sqlite">[]) {
  if (statements.length === 0) return Promise.resolve();
  return db.batch(statements as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]).then(() => undefined);
}

/**
 * The same operations as the localStorage repository, backed by the database
 * and bound to one user. Every statement carries that user's id: the id comes
 * from the authenticated session on the server and is never taken from input.
 */
export class DbRepository implements Repository {
  constructor(
    private readonly db: Db,
    private readonly userId: string,
  ) {}

  async load(): Promise<AppData> {
    const [user] = await this.db.select().from(users).where(eq(users.id, this.userId));
    if (!user) throw new NotFoundError("User");

    const weights = await this.db
      .select({ date: weightEntries.date, kg: weightEntries.kg })
      .from(weightEntries)
      .where(eq(weightEntries.userId, this.userId))
      .orderBy(asc(weightEntries.date));

    const sessionRows = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, this.userId))
      .orderBy(asc(sessions.date), asc(sessions.createdAt));

    const resultRows = await this.db
      .select({
        sessionId: stationResults.sessionId,
        position: stationResults.position,
        exerciseId: stationResults.exerciseId,
        name: stationResults.exerciseName,
        weightKg: stationResults.weightKg,
        reps: stationResults.reps,
      })
      .from(stationResults)
      .innerJoin(sessions, eq(stationResults.sessionId, sessions.id))
      .where(eq(sessions.userId, this.userId))
      .orderBy(asc(stationResults.sessionId), asc(stationResults.position));

    const resultsBySession = new Map<string, Session["results"]>();
    for (const row of resultRows) {
      const list = resultsBySession.get(row.sessionId) ?? [];
      list.push({ exerciseId: row.exerciseId, name: row.name, weightKg: row.weightKg, reps: row.reps });
      resultsBySession.set(row.sessionId, list);
    }

    return {
      ...EMPTY_APP_DATA,
      profile: {
        name: user.name,
        sex: user.sex,
        mainCategory: user.mainCategory as CategoryId,
        bodyWeights: weights,
      },
      sessions: sessionRows.map((row) => ({
        id: row.id,
        date: row.date,
        categoryId: row.categoryId as CategoryId,
        type: row.type,
        bodyWeightKg: row.bodyWeightKg,
        results: resultsBySession.get(row.id) ?? [],
        totalReps: row.totalReps,
        complete: row.complete,
        notes: row.notes,
      })),
      lastExportedAt: user.lastExportedAt,
    };
  }

  async saveProfile(profile: Profile): Promise<void> {
    await runBatch(this.db, this.profileStatements(profile));
  }

  async upsertSession(session: Session): Promise<void> {
    await this.assertKnownExercises([session]);

    const [existing] = await this.db
      .select({ userId: sessions.userId })
      .from(sessions)
      .where(eq(sessions.id, session.id));
    // Same answer for "missing" and "someone else's": no existence leak across users.
    if (existing && existing.userId !== this.userId) throw new NotFoundError("Session");

    let next = session;
    if (!existing && session.bodyWeightKg === null) {
      next = { ...session, bodyWeightKg: await this.bodyWeightOn(session.date) };
    }
    await runBatch(this.db, this.sessionStatements(next, "upsert"));
  }

  async deleteSession(id: string): Promise<void> {
    await runBatch(this.db, [
      this.db.delete(stationResults).where(inArray(stationResults.sessionId, this.ownedSessionId(id))),
      this.db.delete(sessions).where(and(eq(sessions.id, id), eq(sessions.userId, this.userId))),
    ]);
  }

  async setLastExportedAt(isoTimestamp: string): Promise<void> {
    await this.db.update(users).set({ lastExportedAt: isoTimestamp }).where(eq(users.id, this.userId));
  }

  async replaceData(data: Pick<AppData, "profile" | "sessions">): Promise<void> {
    await this.assertKnownExercises(data.sessions);
    const incoming = await this.withoutForeignIds(data.sessions);

    const statements: BatchItem<"sqlite">[] = [];
    if (data.profile) statements.push(...this.profileStatements(data.profile));
    statements.push(
      this.db
        .delete(stationResults)
        .where(
          inArray(
            stationResults.sessionId,
            this.db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, this.userId)),
          ),
        ),
      this.db.delete(sessions).where(eq(sessions.userId, this.userId)),
    );
    for (const session of incoming) statements.push(...this.sessionStatements(session, "insert"));
    await runBatch(this.db, statements);
  }

  /**
   * RF-26: add the sessions (and body weights) a guest kept in the browser.
   * Sessions whose id is already in this account are skipped, so retrying is safe.
   */
  async uploadGuestData(upload: GuestUpload): Promise<GuestUploadResult> {
    await this.assertKnownExercises(upload.sessions);

    const ownIds = new Set<string>();
    for (const part of chunks(upload.sessions.map((s) => s.id))) {
      const rows = await this.db
        .select({ id: sessions.id })
        .from(sessions)
        .where(and(eq(sessions.userId, this.userId), inArray(sessions.id, part)));
      for (const row of rows) ownIds.add(row.id);
    }

    const fresh = upload.sessions.filter((s) => !ownIds.has(s.id));
    const toInsert = await this.withoutForeignIds(fresh);

    const statements: BatchItem<"sqlite">[] = [];
    for (const entry of upload.bodyWeights) {
      statements.push(
        this.db
          .insert(weightEntries)
          .values({ id: randomUUID(), userId: this.userId, date: entry.date, kg: entry.kg })
          .onConflictDoNothing(),
      );
    }
    for (const session of toInsert) statements.push(...this.sessionStatements(session, "insert"));
    await runBatch(this.db, statements);

    return { inserted: toInsert.length, skipped: upload.sessions.length - toInsert.length };
  }

  // -- helpers -------------------------------------------------------------

  private ownedSessionId(id: string) {
    return this.db
      .select({ id: sessions.id })
      .from(sessions)
      .where(and(eq(sessions.id, id), eq(sessions.userId, this.userId)));
  }

  private profileStatements(profile: Profile): BatchItem<"sqlite">[] {
    const byDate = new Map(profile.bodyWeights.map((w) => [w.date, w.kg]));
    const name = profile.name.trim();
    const statements: BatchItem<"sqlite">[] = [
      this.db
        .update(users)
        .set({
          sex: profile.sex,
          mainCategory: profile.mainCategory,
          // An empty name (guest profile) must not blank the account name.
          ...(name ? { name } : {}),
        })
        .where(eq(users.id, this.userId)),
      this.db.delete(weightEntries).where(eq(weightEntries.userId, this.userId)),
    ];
    for (const part of chunks([...byDate])) {
      statements.push(
        this.db.insert(weightEntries).values(
          part.map(([date, kg]) => ({ id: randomUUID(), userId: this.userId, date, kg })),
        ),
      );
    }
    return statements;
  }

  private sessionStatements(session: Session, mode: "insert" | "upsert"): BatchItem<"sqlite">[] {
    const { totalReps, complete } = summarizeResults(session.results);
    const row = {
      id: session.id,
      userId: this.userId,
      categoryId: session.categoryId,
      date: session.date,
      type: session.type,
      bodyWeightKg: session.bodyWeightKg,
      totalReps,
      complete,
      notes: session.notes,
    };
    const insertSession = this.db.insert(sessions).values(row);
    const statements: BatchItem<"sqlite">[] = [
      mode === "insert"
        ? insertSession
        : insertSession.onConflictDoUpdate({
            target: sessions.id,
            set: {
              categoryId: row.categoryId,
              date: row.date,
              type: row.type,
              bodyWeightKg: row.bodyWeightKg,
              totalReps,
              complete,
              notes: row.notes,
            },
            setWhere: eq(sessions.userId, this.userId),
          }),
    ];
    if (mode === "upsert") {
      statements.push(
        this.db.delete(stationResults).where(inArray(stationResults.sessionId, this.ownedSessionId(session.id))),
      );
    }
    statements.push(
      this.db.insert(stationResults).values(
        session.results.map((r, index) => ({
          sessionId: session.id,
          position: index + 1,
          exerciseId: r.exerciseId,
          exerciseName: r.name,
          weightKg: r.weightKg,
          reps: r.reps,
        })),
      ),
    );
    return statements;
  }

  /** Latest recorded weight on or before `date`, from this user's entries. */
  private async bodyWeightOn(date: string): Promise<number | null> {
    const [entry] = await this.db
      .select({ kg: weightEntries.kg })
      .from(weightEntries)
      .where(and(eq(weightEntries.userId, this.userId), lte(weightEntries.date, date)))
      .orderBy(desc(weightEntries.date))
      .limit(1);
    return entry?.kg ?? null;
  }

  /** Every station must point at a catalog exercise of the session's own category. */
  private async assertKnownExercises(list: readonly Session[]): Promise<void> {
    const ids = [...new Set(list.flatMap((s) => s.results.map((r) => r.exerciseId)))];
    if (ids.length === 0) return;
    const known = new Map<string, string>();
    for (const part of chunks(ids, 200)) {
      const rows = await this.db
        .select({ id: exercises.id, categoryId: exercises.categoryId })
        .from(exercises)
        .where(inArray(exercises.id, part));
      for (const row of rows) known.set(row.id, row.categoryId);
    }
    for (const session of list) {
      for (const result of session.results) {
        if (known.get(result.exerciseId) !== session.categoryId) {
          throw new InvalidDataError(`Unknown exercise ${result.exerciseId} for ${session.categoryId}`);
        }
      }
    }
  }

  /** Give a fresh id to any session whose id already belongs to another user. */
  private async withoutForeignIds(list: readonly Session[]): Promise<Session[]> {
    const foreign = new Set<string>();
    for (const part of chunks(list.map((s) => s.id))) {
      const rows = await this.db.select({ id: sessions.id, userId: sessions.userId }).from(sessions).where(inArray(sessions.id, part));
      for (const row of rows) if (row.userId !== this.userId) foreign.add(row.id);
    }
    return list.map((s) => (foreign.has(s.id) ? { ...s, id: randomUUID() } : s));
  }
}
