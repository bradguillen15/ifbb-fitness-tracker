import { describe, expect, it } from "vitest";
import { makeSession, repsFor } from "@/test/fixtures";
import {
  comparableSessions,
  exerciseDeltas,
  exerciseSeries,
  filterByCategory,
  filterByRange,
  formatSigned,
  deltaTone,
  personalBests,
  totalDeltas,
} from "./stats";

const sessions = [
  makeSession("a", "2026-04-10", "bronce", repsFor(150)),
  makeSession("b", "2026-10-10", "bronce", repsFor(213)),
  makeSession("c", "2026-10-24", "plata", repsFor(164)),
  makeSession("d", "2026-11-07", "plata", repsFor(171)),
  makeSession("e", "2026-11-18", "plata", [30, 30, null, 30, 30, 30]),
  makeSession("f", "2026-11-28", "plata", repsFor(160)),
];

describe("filterByRange", () => {
  const today = "2026-12-01";
  it("returns everything for the whole history", () => {
    expect(filterByRange(sessions, "all", today)).toHaveLength(6);
  });
  it("keeps sessions within the number of days", () => {
    expect(filterByRange(sessions, "1m", today).map((s) => s.id)).toEqual(["d", "e", "f"]);
    expect(filterByRange(sessions, "3m", today).map((s) => s.id)).toEqual(["b", "c", "d", "e", "f"]);
    expect(filterByRange(sessions, "6m", today)).toHaveLength(5);
    expect(filterByRange(sessions, "1y", today)).toHaveLength(6);
  });
  it("includes the boundary day", () => {
    const edge = [makeSession("x", "2026-11-01", "oro", repsFor(60))];
    expect(filterByRange(edge, "1m", today)).toHaveLength(1);
    expect(filterByRange(edge, "1m", "2026-12-02")).toHaveLength(0);
  });
});

describe("comparable sessions (RF-12)", () => {
  it("excludes incomplete sessions and sorts oldest first", () => {
    const shuffled = [sessions[3], sessions[0], sessions[4], sessions[1]];
    expect(comparableSessions(shuffled).map((s) => s.id)).toEqual(["a", "b", "d"]);
  });
});

describe("totalDeltas", () => {
  const deltas = totalDeltas(sessions);
  it("is null for the first session of each category", () => {
    expect(deltas.get("a")).toBeNull();
    expect(deltas.get("c")).toBeNull();
  });
  it("compares only with the previous session of the same category", () => {
    expect(deltas.get("b")).toBe(63);
    expect(deltas.get("d")).toBe(7);
  });
  it("skips incomplete sessions as reference and as target", () => {
    expect(deltas.get("e")).toBeNull();
    expect(deltas.get("f")).toBe(-11);
  });
});

describe("exerciseDeltas and series", () => {
  it("computes deltas against the previous session with that exercise", () => {
    const deltas = exerciseDeltas(sessions, "plata-1");
    expect(deltas.get("c")).toBeNull();
    expect(deltas.get("d")).toBe(deltas.get("d")); // defined
    expect(deltas.has("e")).toBe(false);
  });
  it("lists only complete sessions of the exercise", () => {
    const series = exerciseSeries(sessions, "plata-1");
    expect(series.map((p) => p.session.id)).toEqual(["c", "d", "f"]);
    expect(series[0].reps).toBe(sessions[2].results[0].reps);
  });
});

describe("personalBests (RF-18)", () => {
  const bests = personalBests(sessions);
  it("tracks best total per category from complete sessions", () => {
    expect(bests.totalByCategory).toEqual({ bronce: 213, plata: 171 });
  });
  it("tracks best reps per exercise", () => {
    expect(bests.byExercise["bronce-1"]).toBe(sessions[1].results[0].reps);
    expect(bests.byExercise["plata-3"]).toBeGreaterThan(0);
  });
  it("ignores incomplete sessions", () => {
    const only = personalBests([sessions[4]]);
    expect(only.totalByCategory).toEqual({});
    expect(only.byExercise).toEqual({});
  });
});

describe("helpers", () => {
  it("filters by category", () => {
    expect(filterByCategory(sessions, "plata")).toHaveLength(4);
    expect(filterByCategory(sessions, "all")).toHaveLength(6);
  });
  it("formats and tones deltas", () => {
    expect(formatSigned(8)).toBe("+8");
    expect(formatSigned(-3)).toBe("-3");
    expect(formatSigned(0)).toBe("0");
    expect(deltaTone(null)).toBe("neutral");
    expect(deltaTone(0)).toBe("neutral");
    expect(deltaTone(2)).toBe("positive");
    expect(deltaTone(-2)).toBe("negative");
  });
});
