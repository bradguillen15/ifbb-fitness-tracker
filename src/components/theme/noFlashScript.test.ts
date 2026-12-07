import { describe, expect, it } from "vitest";
import { resolveTheme, parseThemePreference, THEME_STORAGE_KEY } from "@/domain/theme";
import { NO_FLASH_SCRIPT } from "./noFlashScript";

function run(stored: string | null, prefersDark: boolean): string | null {
  let attr: string | null = null;
  const fakeWindow = { matchMedia: () => ({ matches: prefersDark }) };
  const fakeDocument = { documentElement: { setAttribute: (_: string, v: string) => (attr = v) } };
  const fakeStorage = { getItem: (k: string) => (k === THEME_STORAGE_KEY ? stored : null) };
  new Function("window", "document", "localStorage", NO_FLASH_SCRIPT)(fakeWindow, fakeDocument, fakeStorage);
  return attr;
}

describe("NO_FLASH_SCRIPT", () => {
  it("matches resolveTheme for every stored value and OS setting", () => {
    for (const stored of [null, "system", "light", "dark", "junk"]) {
      for (const prefersDark of [true, false]) {
        expect(run(stored, prefersDark)).toBe(resolveTheme(parseThemePreference(stored), prefersDark));
      }
    }
  });

  it("falls back to dark when storage and matchMedia both fail", () => {
    let attr: string | null = null;
    const boom = () => {
      throw new Error("blocked");
    };
    new Function("window", "document", "localStorage", NO_FLASH_SCRIPT)(
      { matchMedia: boom },
      { documentElement: { setAttribute: (_: string, v: string) => (attr = v) } },
      { getItem: boom },
    );
    expect(attr).toBe("dark");
  });
});
