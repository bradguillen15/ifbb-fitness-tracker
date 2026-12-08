import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`);

export const categories = sqliteTable("categories", {
  /** Stable slug: bronce | plata | oro. */
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /**
   * Exercise that breaks ties in competition. Plain text (no foreign key) because
   * categories and exercises reference each other.
   */
  tiebreakExerciseId: text("tiebreak_exercise_id").notNull(),
});

export const exercises = sqliteTable(
  "exercises",
  {
    id: text("id").primaryKey(),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id),
    /** 1-based station order inside the category. */
    sortOrder: integer("sort_order").notNull(),
    name: text("name").notNull(),
    /** Null means body weight. */
    weightMaleKg: real("weight_male_kg"),
    weightFemaleKg: real("weight_female_kg"),
    /** Optional https photo of the exercise, chosen by an admin. */
    imageUrl: text("image_url"),
    /** Attribution shown under the photo. */
    imageCredit: text("image_credit"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [uniqueIndex("exercises_category_order_idx").on(t.categoryId, t.sortOrder)],
);

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  /** Null for accounts created through Google: they cannot sign in with a password. */
  passwordHash: text("password_hash"),
  /** Bumped when credentials are invalidated (e.g. password removed by a Google link): older JWTs stop working. */
  authVersion: integer("auth_version").notNull().default(0),
  role: text("role", { enum: ["competitor", "admin"] })
    .notNull()
    .default("competitor"),
  /** Null until the user completes the profile setup (first session). */
  sex: text("sex", { enum: ["male", "female"] }),
  mainCategory: text("main_category").references(() => categories.id),
  /** ISO date, optional and private by default. */
  birthDate: text("birth_date"),
  heightCm: real("height_cm"),
  createdAt: createdAt(),
});

export const weightEntries = sqliteTable(
  "weight_entries",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** ISO date, YYYY-MM-DD. */
    date: text("date").notNull(),
    kg: real("kg").notNull(),
  },
  (t) => [uniqueIndex("weight_entries_user_date_idx").on(t.userId, t.date)],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id),
    /** ISO date, YYYY-MM-DD. */
    date: text("date").notNull(),
    type: text("type", { enum: ["training", "competition"] }).notNull(),
    /** Snapshot of the body weight in force on `date`. */
    bodyWeightKg: real("body_weight_kg"),
    /** Snapshot of the total so charts do not change when the catalog does. */
    totalReps: integer("total_reps").notNull(),
    complete: integer("complete", { mode: "boolean" }).notNull(),
    notes: text("notes").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_date_idx").on(t.userId, t.date)],
);

export const stationResults = sqliteTable(
  "station_results",
  {
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    /** 1-based station position. */
    position: integer("position").notNull(),
    exerciseId: text("exercise_id")
      .notNull()
      .references(() => exercises.id),
    /** Snapshots taken when the session was saved. */
    exerciseName: text("exercise_name").notNull(),
    weightKg: real("weight_kg"),
    /** Null means the station was not entered. */
    reps: integer("reps"),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.position] })],
);

/** Fixed-window counters for rate limiting. `key` is e.g. "signin:email:<email>". */
export const rateLimits = sqliteTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  /** Window start, epoch milliseconds. */
  windowStart: integer("window_start").notNull(),
});
