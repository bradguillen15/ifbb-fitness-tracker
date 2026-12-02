export type CategoryId = "bronce" | "plata" | "oro";
export type Sex = "male" | "female";
export type SessionType = "training" | "competition";

/** Number of stations in every category circuit. */
export const STATION_COUNT = 6;

export interface CatalogExercise {
  id: string;
  /** 1-based station order inside the category. */
  order: number;
  name: string;
  /** Weight in kg for men, `null` means body weight. */
  weightMaleKg: number | null;
  /** Weight in kg for women, `null` means body weight. */
  weightFemaleKg: number | null;
}

export interface CatalogCategory {
  id: CategoryId;
  name: string;
  /** Exercise that breaks ties in competition (always the last station). */
  tiebreakExerciseId: string;
  exercises: CatalogExercise[];
}

export interface Catalog {
  categories: CatalogCategory[];
}

/** One station result. Name and weight are snapshots taken when the session was created. */
export interface SessionResult {
  exerciseId: string;
  name: string;
  weightKg: number | null;
  /** `null` means the station was not entered. */
  reps: number | null;
}

export interface Session {
  id: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  categoryId: CategoryId;
  type: SessionType;
  bodyWeightKg: number | null;
  results: SessionResult[];
  totalReps: number;
  /** True when every station has reps entered. */
  complete: boolean;
  notes: string;
}

export interface BodyWeightEntry {
  date: string;
  kg: number;
}

export interface Profile {
  name: string;
  sex: Sex;
  mainCategory: CategoryId;
  bodyWeights: BodyWeightEntry[];
}

/** Everything the guest mode keeps on the device. */
export interface AppData {
  profile: Profile | null;
  sessions: Session[];
  /** ISO timestamp of the last export, `null` if never exported. */
  lastExportedAt: string | null;
}

export const EMPTY_APP_DATA: AppData = {
  profile: null,
  sessions: [],
  lastExportedAt: null,
};
