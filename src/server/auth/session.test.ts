import { describe, expect, it } from "vitest";
import { isAuthVersionCurrent } from "./session";

describe("isAuthVersionCurrent", () => {
  it("accepts a matching version", () => {
    expect(isAuthVersionCurrent(2, 2)).toBe(true);
  });
  it("treats a missing token version as 0", () => {
    expect(isAuthVersionCurrent(undefined, 0)).toBe(true);
    expect(isAuthVersionCurrent(undefined, 1)).toBe(false);
  });
  it("rejects a stale token", () => {
    expect(isAuthVersionCurrent(0, 1)).toBe(false);
  });
});
