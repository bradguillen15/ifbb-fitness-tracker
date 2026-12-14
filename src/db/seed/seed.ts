import { catalog } from "@/data/catalog";
import { getCategory, buildResults } from "@/domain/catalog";
import { DEFAULT_COUNTRY_CODE } from "@/domain/country";
import { bodyWeightAt, summarizeResults } from "@/domain/session";
import { hashPassword, DEFAULT_BCRYPT_ROUNDS } from "@/server/auth/password";
import { eq } from "drizzle-orm";
import type { CategoryId, SessionType } from "@/domain/types";
import type { Db } from "../client";
import { categories, exercises, sessions, stationResults, users, weightEntries } from "../schema";
import { DEMO_PASSWORD, DEMO_USERS, SESSION_SPLIT, splitReps, type DemoUser } from "./demo-data";

export interface SeedOptions {
  bcryptRounds?: number;
}

export interface SeededUser {
  email: string;
  role: string;
  sex: string;
  mainCategory: string;
  sessionCount: number;
}

export interface SeedSummary {
  users: SeededUser[];
}

/** Insert-or-ignore the static catalog. Safe on any database: it never touches users or sessions. */
export async function seedCatalog(db: Db) {
  for (const category of catalog.categories) {
    await db
      .insert(categories)
      .values({
        id: category.id,
        name: category.name,
        tiebreakExerciseId: category.tiebreakExerciseId,
      })
      .onConflictDoNothing();
    for (const exercise of category.exercises) {
      await db
        .insert(exercises)
        .values({
          id: exercise.id,
          categoryId: category.id,
          sortOrder: exercise.order,
          name: exercise.name,
          weightMaleKg: exercise.weightMaleKg,
          weightFemaleKg: exercise.weightFemaleKg,
        })
        .onConflictDoNothing();
    }
  }
}

/** Inserts the demo account and its body weights (each only when missing). */
export async function insertDemoUser(db: Db, user: DemoUser, passwordHash: string) {
  await db
    .insert(users)
    .values({
      id: user.id,
      name: user.name,
      email: user.email,
      passwordHash,
      role: user.role,
      sex: user.sex,
      mainCategory: user.mainCategory,
      countryCode: DEFAULT_COUNTRY_CODE,
    })
    .onConflictDoNothing();

  for (const [date, kg] of user.weights) {
    await db
      .insert(weightEntries)
      .values({ id: `${user.id}-w-${date}`, userId: user.id, date, kg })
      .onConflictDoNothing();
  }
}

/** One demo session: `reps` per station in catalog order, `null` for a station left empty. */
export interface DemoSessionSpec {
  id: string;
  date: string;
  categoryId: CategoryId;
  type?: SessionType;
  reps: readonly (number | null)[];
  /** Team session the session is linked to, when it was logged as part of one. */
  teamSessionId?: string;
}

/** Inserts one session with its station snapshots, only when missing. Totals and completeness are derived from `reps`. */
export async function insertDemoSession(
  db: Db,
  user: Pick<DemoUser, "id" | "sex" | "weights">,
  spec: DemoSessionSpec,
) {
  const category = getCategory(catalog, spec.categoryId);
  if (!category) throw new Error(`Unknown category ${spec.categoryId}`);
  const history = user.weights.map(([date, kg]) => ({ date, kg }));
  const results = buildResults(category, user.sex, spec.reps);
  const { totalReps, complete } = summarizeResults(results);

  await db
    .insert(sessions)
    .values({
      id: spec.id,
      userId: user.id,
      categoryId: spec.categoryId,
      date: spec.date,
      type: spec.type ?? "training",
      bodyWeightKg: bodyWeightAt(history, spec.date),
      totalReps,
      complete,
      notes: "",
      teamSessionId: spec.teamSessionId ?? null,
    })
    .onConflictDoNothing();
  for (const [index, result] of results.entries()) {
    await db
      .insert(stationResults)
      .values({
        sessionId: spec.id,
        position: index + 1,
        exerciseId: result.exerciseId,
        exerciseName: result.name,
        weightKg: result.weightKg,
        reps: result.reps,
      })
      .onConflictDoNothing();
  }
}

async function seedDemoUser(db: Db, user: DemoUser, passwordHash: string) {
  await insertDemoUser(db, user, passwordHash);
  for (const [date, categoryId, total] of user.sessions) {
    await insertDemoSession(db, user, {
      id: `${user.id}-s-${date}`,
      date,
      categoryId,
      reps: splitReps(total, SESSION_SPLIT[categoryId]),
    });
  }
}

/**
 * Idempotent: catalog and demo data are inserted only when missing, so running
 * it twice (or over an edited database) never duplicates or overwrites rows.
 */
export async function seedDatabase(db: Db, options: SeedOptions = {}): Promise<SeedSummary> {
  const rounds = options.bcryptRounds ?? DEFAULT_BCRYPT_ROUNDS;
  await seedCatalog(db);

  const passwordHash = await hashPassword(DEMO_PASSWORD, rounds);
  for (const user of DEMO_USERS) {
    await seedDemoUser(db, user, passwordHash);
  }

  return { users: await summarizeUsers(db, DEMO_USERS) };
}

/** Each account with its current number of sessions (read from the database). */
export async function summarizeUsers(db: Db, accounts: readonly DemoUser[]): Promise<SeededUser[]> {
  const summary: SeededUser[] = [];
  for (const user of accounts) {
    const rows = await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, user.id));
    summary.push({
      email: user.email,
      role: user.role,
      sex: user.sex,
      mainCategory: user.mainCategory,
      sessionCount: rows.length,
    });
  }
  return summary;
}
