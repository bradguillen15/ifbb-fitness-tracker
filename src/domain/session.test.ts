import { describe, expect, it } from "vitest";
import { catalog } from "@/data/catalog";
import {
  CATEGORY_IDS,
  buildResults,
  findExercise,
  firstExerciseId,
  formatWeight,
  getCategory,
} from "./catalog";
import {
  bodyWeightAt,
  createSession,
  normalizeSession,
  summarizeResults,
  updateSessionFields,
} from "./session";

describe("catalog data", () => {
  it("has 3 categories with 6 ordered exercises each", () => {
    expect(catalog.categories.map((c) => c.id)).toEqual([...CATEGORY_IDS]);
    for (const c of catalog.categories) {
      expect(c.exercises).toHaveLength(6);
      expect(c.exercises.map((e) => e.order)).toEqual([1, 2, 3, 4, 5, 6]);
      expect(c.tiebreakExerciseId).toBe(c.exercises[5].id);
    }
  });
  it("matches BRD weights for a sample", () => {
    const oro = getCategory(catalog, "oro")!;
    expect(oro.exercises[3]).toMatchObject({ weightMaleKg: 50, weightFemaleKg: 30 });
    const bronce = getCategory(catalog, "bronce")!;
    expect(bronce.exercises[3]).toMatchObject({ weightMaleKg: 12.5, weightFemaleKg: 7.5 });
    expect(bronce.exercises[0]).toMatchObject({ weightMaleKg: null, weightFemaleKg: null });
  });
  it("finds an exercise with its category and the first station of a category", () => {
    const oro = getCategory(catalog, "oro")!;
    expect(findExercise(catalog, oro.exercises[2].id)?.category.id).toBe("oro");
    expect(findExercise(catalog, "nope")).toBeUndefined();
    expect(firstExerciseId(catalog, "plata")).toBe(getCategory(catalog, "plata")!.exercises[0].id);
    expect(firstExerciseId({ categories: [] }, "plata")).toBeUndefined();
  });
  it("formats weights", () => {
    expect(formatWeight(null, "es", "Peso corporal")).toBe("Peso corporal");
    expect(formatWeight(12.5, "es", "Peso corporal")).toBe("12,5 kg");
    expect(formatWeight(12.5, "en", "Body weight")).toBe("12.5 kg");
  });
});

describe("sessions", () => {
  const plata = getCategory(catalog, "plata")!;

  it("snapshots name and weight for the athlete's sex", () => {
    const female = buildResults(plata, "female", [1, 2, 3, 4, 5, 6]);
    expect(female[1]).toMatchObject({ exerciseId: "plata-2", name: "Jefferson squat", weightKg: 40, reps: 2 });
    const male = buildResults(plata, "male", []);
    expect(male[1].weightKg).toBe(60);
    expect(male[1].reps).toBeNull();
  });

  it("computes total and completeness", () => {
    const full = createSession({
      id: "1", date: "2026-12-01", category: plata, type: "training", sex: "male",
      bodyWeightHistory: [], reps: [10, 10, 10, 10, 10, 10], notes: "  ok ",
    });
    expect(full.totalReps).toBe(60);
    expect(full.complete).toBe(true);
    expect(full.notes).toBe("ok");
    const partial = createSession({
      id: "2", date: "2026-12-01", category: plata, type: "training", sex: "male",
      bodyWeightHistory: [], reps: [10, null, 10, 10, 10, 10], notes: "",
    });
    expect(partial.totalReps).toBe(50);
    expect(partial.complete).toBe(false);
    expect(summarizeResults([])).toEqual({ totalReps: 0, complete: false });
  });

  it("treats an explicit 0 as entered", () => {
    const s = createSession({
      id: "3", date: "2026-12-01", category: plata, type: "training", sex: "male",
      bodyWeightHistory: [], reps: [0, 0, 0, 0, 0, 0], notes: "",
    });
    expect(s.complete).toBe(true);
  });

  it("uses the latest body weight on or before the session date", () => {
    const history = [
      { date: "2026-01-01", kg: 80 },
      { date: "2026-06-01", kg: 78 },
      { date: "2026-12-10", kg: 76 },
    ];
    expect(bodyWeightAt(history, "2025-12-31")).toBeNull();
    expect(bodyWeightAt(history, "2026-06-01")).toBe(78);
    expect(bodyWeightAt(history, "2026-12-01")).toBe(78);
    expect(bodyWeightAt([], "2026-12-01")).toBeNull();
  });

  it("keeps snapshots when editing and refreshes body weight if the date moves", () => {
    const base = createSession({
      id: "4", date: "2026-12-01", category: plata, type: "training", sex: "female",
      bodyWeightHistory: [{ date: "2026-01-01", kg: 60 }], reps: [1, 1, 1, 1, 1, 1], notes: "",
    });
    const edited = updateSessionFields(base, {
      date: "2026-12-05", type: "competition", reps: [2, 2, 2, 2, 2, null], notes: "x",
      bodyWeightHistory: [{ date: "2026-01-01", kg: 60 }, { date: "2026-12-03", kg: 59 }],
    });
    expect(edited.results[1].weightKg).toBe(40);
    expect(edited.totalReps).toBe(10);
    expect(edited.complete).toBe(false);
    expect(edited.bodyWeightKg).toBe(59);
    expect(edited.type).toBe("competition");
  });
});

describe("normalizeSession", () => {
  const plata = getCategory(catalog, "plata")!;
  const history = [
    { date: "2026-10-01", kg: 80 },
    { date: "2026-11-01", kg: 78 },
  ];
  const base = createSession({
    id: "s1",
    date: "2026-11-15",
    category: plata,
    type: "training",
    sex: "male",
    bodyWeightHistory: [],
    reps: [10, 10, 10, 10, 10, 10],
    notes: "",
  });

  it("recomputes totals from the results instead of trusting the input", () => {
    const tampered = { ...base, totalReps: 999, complete: false };
    expect(normalizeSession(tampered, [])).toMatchObject({ totalReps: 60, complete: true });
  });

  it("marks a session with an empty station as incomplete", () => {
    const partial = { ...base, results: base.results.map((r, i) => (i === 0 ? { ...r, reps: null } : r)) };
    expect(normalizeSession({ ...partial, complete: true }, [])).toMatchObject({
      totalReps: 50,
      complete: false,
    });
  });

  it("fills a missing body weight from the latest entry on or before the date", () => {
    expect(normalizeSession(base, history).bodyWeightKg).toBe(78);
  });

  it("keeps an existing body weight and leaves it null without history", () => {
    expect(normalizeSession({ ...base, bodyWeightKg: 70 }, history).bodyWeightKg).toBe(70);
    expect(normalizeSession(base, []).bodyWeightKg).toBeNull();
  });
});
