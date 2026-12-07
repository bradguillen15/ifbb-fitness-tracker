import { describe, expect, it } from "vitest";
import {
  editWeight,
  parseBodyWeightKg,
  removeWeight,
  sortWeightsAsc,
  sortWeightsDesc,
  upsertWeight,
} from "./bodyWeight";

const w = (date: string, kg: number) => ({ date, kg });

describe("parseBodyWeightKg", () => {
  it("accepts dot and comma decimals and rounds to one decimal", () => {
    expect(parseBodyWeightKg("72.5")).toBe(72.5);
    expect(parseBodyWeightKg(" 72,56 ")).toBe(72.6);
  });

  it("rejects empty, non-numeric and out-of-range values", () => {
    expect(parseBodyWeightKg("")).toBeNull();
    expect(parseBodyWeightKg("abc")).toBeNull();
    expect(parseBodyWeightKg("19.9")).toBeNull();
    expect(parseBodyWeightKg("400.1")).toBeNull();
    expect(parseBodyWeightKg("20")).toBe(20);
    expect(parseBodyWeightKg("400")).toBe(400);
  });
});

describe("weight entry helpers", () => {
  const entries = [w("2026-11-01", 80), w("2026-12-01", 78)];

  it("sorts both ways without mutating", () => {
    const shuffled = [entries[1], entries[0]];
    expect(sortWeightsAsc(shuffled)).toEqual(entries);
    expect(sortWeightsDesc(entries).map((e) => e.date)).toEqual(["2026-12-01", "2026-11-01"]);
    expect(shuffled[0].date).toBe("2026-12-01");
  });

  it("adds in order and replaces the same date", () => {
    expect(upsertWeight(entries, w("2026-11-15", 79)).map((e) => e.date)).toEqual([
      "2026-11-01",
      "2026-11-15",
      "2026-12-01",
    ]);
    expect(upsertWeight(entries, w("2026-12-01", 77.5))).toEqual([w("2026-11-01", 80), w("2026-12-01", 77.5)]);
  });

  it("edits kg, or moves an entry over another date", () => {
    expect(editWeight(entries, "2026-11-01", w("2026-11-01", 81))).toEqual([w("2026-11-01", 81), w("2026-12-01", 78)]);
    expect(editWeight(entries, "2026-11-01", w("2026-12-01", 79))).toEqual([w("2026-12-01", 79)]);
  });

  it("removes by date", () => {
    expect(removeWeight(entries, "2026-11-01")).toEqual([w("2026-12-01", 78)]);
    expect(removeWeight(entries, "2000-01-01")).toEqual(entries);
  });
});
