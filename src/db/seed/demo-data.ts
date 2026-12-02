import type { CategoryId, Sex } from "@/domain/types";

export const DEMO_PASSWORD = "password";

export interface DemoUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: "competitor" | "admin";
  sex: Sex;
  mainCategory: CategoryId;
  /** [ISO date, kg] pairs. */
  weights: [string, number][];
  /** [ISO date, category, total reps] triples. */
  sessions: [string, CategoryId, number][];
}

/** Share of the session total done at each station (from the approved design). */
export const SESSION_SPLIT: Record<CategoryId, number[]> = {
  bronce: [0.14, 0.2, 0.22, 0.16, 0.18, 0.1],
  plata: [0.172, 0.204, 0.22, 0.161, 0.151, 0.092],
  oro: [0.14, 0.18, 0.2, 0.17, 0.16, 0.15],
};

export const DEMO_USERS: DemoUser[] = [
  {
    id: "demo-admin",
    name: "Admin Demo",
    username: "admin",
    email: "admin@demo.local",
    role: "admin",
    sex: "male",
    mainCategory: "oro",
    weights: [],
    sessions: [],
  },
  {
    id: "demo-atleta",
    name: "Atleta Demo",
    username: "atleta",
    email: "atleta@demo.local",
    role: "competitor",
    sex: "male",
    mainCategory: "plata",
    weights: [
      ["2026-04-01", 78.5],
      ["2026-08-01", 77],
      ["2026-11-01", 76.5],
    ],
    // History from docs/design/Main.dc.html: Bronce until October, then Plata.
    sessions: [
      ["2026-04-10", "bronce", 150],
      ["2026-04-28", "bronce", 158],
      ["2026-05-15", "bronce", 165],
      ["2026-06-05", "bronce", 170],
      ["2026-06-25", "bronce", 176],
      ["2026-07-15", "bronce", 180],
      ["2026-08-05", "bronce", 182],
      ["2026-08-22", "bronce", 190],
      ["2026-09-10", "bronce", 198],
      ["2026-09-26", "bronce", 205],
      ["2026-10-10", "bronce", 213],
      ["2026-10-24", "plata", 164],
      ["2026-11-07", "plata", 171],
      ["2026-11-18", "plata", 179],
      ["2026-11-28", "plata", 186],
    ],
  },
  {
    id: "demo-atleta2",
    name: "Atleta Dos",
    username: "atleta2",
    email: "atleta2@demo.local",
    role: "competitor",
    sex: "female",
    mainCategory: "bronce",
    weights: [
      ["2026-09-15", 61.5],
      ["2026-11-01", 62],
    ],
    sessions: [
      ["2026-10-05", "bronce", 118],
      ["2026-10-26", "bronce", 126],
      ["2026-11-16", "bronce", 133],
      ["2026-11-27", "bronce", 139],
    ],
  },
];

/** Split `total` across stations by `shares`; rounding drift goes to the largest station. */
export function splitReps(total: number, shares: readonly number[]): number[] {
  const reps = shares.map((share) => Math.round(total * share));
  const drift = total - reps.reduce((sum, r) => sum + r, 0);
  const largest = shares.indexOf(Math.max(...shares));
  reps[largest] += drift;
  return reps;
}
