import { randomUUID } from "node:crypto";
import { and, asc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { categories, exercises, users } from "@/db/schema";
import type {
  ReorderExercisesInput,
  ReplaceExerciseInput,
  SetTiebreakInput,
  SetUserRoleInput,
  UpdateExerciseInput,
} from "@/data/adminSchema";
import { isPermutationOf } from "@/domain/exercises";
import type { Catalog } from "@/domain/types";
import { CatalogConflictError, LastAdminError } from "@/server/admin/errors";
import { assertAdmin } from "@/server/admin/guard";
import { loadCatalog } from "./catalog";
import { NotFoundError } from "./dbRepository";

/** Temporary station order used while reordering, above any real order, so the unique index never trips. */
const REORDER_OFFSET = 1000;

export interface RetiredExercise {
  id: string;
  categoryId: string;
  name: string;
}

export interface AdminCatalog {
  catalog: Catalog;
  retired: RetiredExercise[];
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "competitor" | "admin";
}

/**
 * Operations reserved for admins (BRD RF-20 to RF-23). Every method re-checks the
 * caller's role in the database first, so no action can skip the guard. `actorId`
 * must come from the authenticated session, never from client input.
 *
 * Catalog edits only touch `exercises` and `categories`: recorded sessions keep the
 * exercise name and weight they snapshotted in `station_results`, and exercises are
 * deactivated, never deleted, so history keeps its foreign keys.
 */
export class AdminRepository {
  constructor(
    private readonly db: Db,
    private readonly actorId: string | undefined,
  ) {}

  private guard() {
    return assertAdmin(this.db, this.actorId);
  }

  async loadCatalog(): Promise<AdminCatalog> {
    await this.guard();
    const catalog = await loadCatalog(this.db);
    const retired = await this.db
      .select({ id: exercises.id, categoryId: exercises.categoryId, name: exercises.name })
      .from(exercises)
      .where(eq(exercises.active, false))
      .orderBy(asc(exercises.categoryId), asc(exercises.name));
    return { catalog, retired };
  }

  /** RF-21: rename an active exercise and change its men and women weights. */
  async updateExercise(input: UpdateExerciseInput): Promise<void> {
    await this.guard();
    const result = await this.db
      .update(exercises)
      .set({
        name: input.name,
        weightMaleKg: input.weightMaleKg,
        weightFemaleKg: input.weightFemaleKg,
        imageUrl: input.imageUrl ?? null,
        imageCredit: input.imageCredit ?? null,
      })
      .where(and(eq(exercises.id, input.id), eq(exercises.active, true)));
    if (result.rowsAffected === 0) throw new NotFoundError("Exercise");
  }

  /**
   * RF-21: deactivate an exercise and create a new one in the same station. A circuit always
   * has STATION_COUNT active stations, so deactivating and creating are one atomic step. The
   * old exercise is parked at a non-positive order, keeping its row for the recorded sessions.
   * When it was the tie-break, the new exercise takes over.
   */
  async replaceExercise(input: ReplaceExerciseInput): Promise<{ id: string }> {
    await this.guard();
    const [old] = await this.db
      .select()
      .from(exercises)
      .where(and(eq(exercises.id, input.id), eq(exercises.active, true)));
    if (!old) throw new NotFoundError("Exercise");

    const [lowest] = await this.db
      .select({ min: sql<number>`min(${exercises.sortOrder})` })
      .from(exercises)
      .where(eq(exercises.categoryId, old.categoryId));
    const parkedOrder = Math.min(0, lowest?.min ?? 0) - 1;
    const newId = `${old.categoryId}-${randomUUID().slice(0, 8)}`;

    await this.db.batch([
      this.db.update(exercises).set({ active: false, sortOrder: parkedOrder }).where(eq(exercises.id, old.id)),
      this.db.insert(exercises).values({
        id: newId,
        categoryId: old.categoryId,
        sortOrder: old.sortOrder,
        name: input.name,
        weightMaleKg: input.weightMaleKg,
        weightFemaleKg: input.weightFemaleKg,
        imageUrl: input.imageUrl ?? null,
        imageCredit: input.imageCredit ?? null,
        active: true,
      }),
      this.db
        .update(categories)
        .set({ tiebreakExerciseId: newId })
        .where(and(eq(categories.id, old.categoryId), eq(categories.tiebreakExerciseId, old.id))),
    ]);
    return { id: newId };
  }

  /** RF-21: set the station order of a category. `exerciseIds` must be its active exercises in the new order. */
  async reorderExercises(input: ReorderExercisesInput): Promise<void> {
    await this.guard();
    const active = await this.db
      .select({ id: exercises.id })
      .from(exercises)
      .where(and(eq(exercises.categoryId, input.categoryId), eq(exercises.active, true)));
    if (!isPermutationOf(input.exerciseIds, active.map((e) => e.id))) {
      throw new CatalogConflictError("The order must list each active exercise of the category once");
    }
    const move = (order: (index: number) => number) =>
      input.exerciseIds.map((exerciseId, index) =>
        this.db.update(exercises).set({ sortOrder: order(index) }).where(eq(exercises.id, exerciseId)),
      );
    const [first, ...rest] = [...move((i) => REORDER_OFFSET + i + 1), ...move((i) => i + 1)];
    await this.db.batch([first, ...rest]);
  }

  /** RF-22: the tie-break must be an active exercise of the same category. */
  async setTiebreak(input: SetTiebreakInput): Promise<void> {
    await this.guard();
    const [exercise] = await this.db
      .select({ id: exercises.id })
      .from(exercises)
      .where(
        and(
          eq(exercises.id, input.exerciseId),
          eq(exercises.categoryId, input.categoryId),
          eq(exercises.active, true),
        ),
      );
    if (!exercise) throw new CatalogConflictError("The tie-break must be an active exercise of the category");
    const result = await this.db
      .update(categories)
      .set({ tiebreakExerciseId: input.exerciseId })
      .where(eq(categories.id, input.categoryId));
    if (result.rowsAffected === 0) throw new NotFoundError("Category");
  }

  async listUsers(): Promise<AdminUser[]> {
    await this.guard();
    return this.db
      .select({ id: users.id, name: users.name, email: users.email, role: users.role })
      .from(users)
      .orderBy(asc(users.email));
  }

  /**
   * RF-23: grant or revoke admin. The revoke is one conditional UPDATE, so two admins revoking
   * each other at once cannot leave the app without an admin.
   */
  async setUserRole(input: SetUserRoleInput): Promise<void> {
    await this.guard();
    const [target] = await this.db.select({ role: users.role }).from(users).where(eq(users.id, input.userId));
    if (!target) throw new NotFoundError("User");
    if (target.role === input.role) return;

    if (input.role === "admin") {
      await this.db.update(users).set({ role: "admin" }).where(eq(users.id, input.userId));
      return;
    }
    const result = await this.db
      .update(users)
      .set({ role: "competitor" })
      .where(
        and(
          eq(users.id, input.userId),
          eq(users.role, "admin"),
          sql`(select count(*) from ${users} where ${users.role} = 'admin') > 1`,
        ),
      );
    if (result.rowsAffected === 0) throw new LastAdminError();
  }
}
