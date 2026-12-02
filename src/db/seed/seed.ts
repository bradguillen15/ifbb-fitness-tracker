import { catalog } from "@/data/catalog";
import { getCategory, buildResults } from "@/domain/catalog";
import { bodyWeightAt, summarizeResults } from "@/domain/session";
import { hashPassword, DEFAULT_BCRYPT_ROUNDS } from "@/server/auth/password";
import { eq } from "drizzle-orm";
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

async function seedDemoUser(db: Db, user: DemoUser, passwordHash: string) {
  await db
    .insert(users)
    .values({
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      passwordHash,
      role: user.role,
      sex: user.sex,
      mainCategory: user.mainCategory,
    })
    .onConflictDoNothing();

  const history = user.weights.map(([date, kg]) => ({ date, kg }));
  for (const { date, kg } of history) {
    await db
      .insert(weightEntries)
      .values({ id: `${user.id}-w-${date}`, userId: user.id, date, kg })
      .onConflictDoNothing();
  }

  for (const [date, categoryId, total] of user.sessions) {
    const category = getCategory(catalog, categoryId);
    if (!category) throw new Error(`Unknown category ${categoryId}`);
    const results = buildResults(category, user.sex, splitReps(total, SESSION_SPLIT[categoryId]));
    const { totalReps, complete } = summarizeResults(results);
    const sessionId = `${user.id}-s-${date}`;

    await db
      .insert(sessions)
      .values({
        id: sessionId,
        userId: user.id,
        categoryId,
        date,
        type: "training",
        bodyWeightKg: bodyWeightAt(history, date),
        totalReps,
        complete,
        notes: "",
      })
      .onConflictDoNothing();
    for (const [index, result] of results.entries()) {
      await db
        .insert(stationResults)
        .values({
          sessionId,
          position: index + 1,
          exerciseId: result.exerciseId,
          exerciseName: result.name,
          weightKg: result.weightKg,
          reps: result.reps,
        })
        .onConflictDoNothing();
    }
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

  const summary: SeededUser[] = [];
  for (const user of DEMO_USERS) {
    const rows = await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, user.id));
    summary.push({
      email: user.email,
      role: user.role,
      sex: user.sex,
      mainCategory: user.mainCategory,
      sessionCount: rows.length,
    });
  }
  return { users: summary };
}
