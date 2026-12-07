import { describe, expect, it } from "vitest";
import { DEFAULT_THEME_PREFERENCE, parseThemePreference } from "./theme";

describe("parseThemePreference", () => {
  it("accepts the two valid values", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
  });

  it("defaults to dark", () => {
    expect(DEFAULT_THEME_PREFERENCE).toBe("dark");
  });

  it("migrates the retired system value to dark", () => {
    expect(parseThemePreference("system")).toBe("dark");
  });

  it("falls back to dark for missing or unknown values", () => {
    for (const bad of [null, undefined, "", "Light", "blue", 1, {}]) {
      expect(parseThemePreference(bad)).toBe("dark");
    }
  });
});
