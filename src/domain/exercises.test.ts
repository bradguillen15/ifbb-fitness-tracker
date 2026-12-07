import { describe, expect, it } from "vitest";
import { isPermutationOf, moveItem, parseExerciseWeight } from "./exercises";

describe("parseExerciseWeight", () => {
  it("treats empty text as body weight", () => {
    expect(parseExerciseWeight("")).toBeNull();
    expect(parseExerciseWeight("   ")).toBeNull();
  });

  it("accepts decimals with a dot or a comma", () => {
    expect(parseExerciseWeight("12.5")).toBe(12.5);
    expect(parseExerciseWeight("7,5")).toBe(7.5);
  });

  it("rejects zero, negatives, text and values over the limit", () => {
    for (const bad of ["0", "-3", "abc", "501", "NaN"]) expect(parseExerciseWeight(bad)).toBeUndefined();
  });
});

describe("moveItem", () => {
  it("swaps with the neighbour", () => {
    expect(moveItem(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 1, 1)).toEqual(["a", "c", "b"]);
  });

  it("keeps the order at the edges and never mutates the input", () => {
    const input = ["a", "b"];
    expect(moveItem(input, 0, -1)).toEqual(["a", "b"]);
    expect(moveItem(input, 1, 1)).toEqual(["a", "b"]);
    expect(input).toEqual(["a", "b"]);
  });
});

describe("isPermutationOf", () => {
  it("accepts any order of the same ids", () => {
    expect(isPermutationOf(["b", "a"], ["a", "b"])).toBe(true);
  });

  it("rejects missing, extra, unknown and duplicated ids", () => {
    expect(isPermutationOf(["a"], ["a", "b"])).toBe(false);
    expect(isPermutationOf(["a", "b", "c"], ["a", "b"])).toBe(false);
    expect(isPermutationOf(["a", "x"], ["a", "b"])).toBe(false);
    expect(isPermutationOf(["a", "a"], ["a", "b"])).toBe(false);
  });
});
