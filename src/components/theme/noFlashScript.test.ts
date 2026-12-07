import { describe, expect, it } from "vitest";
import { parseThemePreference, THEME_STORAGE_KEY } from "@/domain/theme";
import { NO_FLASH_SCRIPT } from "./noFlashScript";

function run(stored: string | null): string | null {
  let attr: string | null = null;
  const fakeDocument = { documentElement: { setAttribute: (_: string, v: string) => (attr = v) } };
  const fakeStorage = { getItem: (k: string) => (k === THEME_STORAGE_KEY ? stored : null) };
  new Function("document", "localStorage", NO_FLASH_SCRIPT)(fakeDocument, fakeStorage);
  return attr;
}

describe("NO_FLASH_SCRIPT", () => {
  it("matches parseThemePreference for every stored value", () => {
    for (const stored of [null, "system", "light", "dark", "junk"]) {
      expect(run(stored)).toBe(parseThemePreference(stored));
    }
  });

  it("falls back to dark when storage throws", () => {
    let attr: string | null = null;
    new Function("document", "localStorage", NO_FLASH_SCRIPT)(
      { documentElement: { setAttribute: (_: string, v: string) => (attr = v) } },
      {
        getItem: () => {
          throw new Error("blocked");
        },
      },
    );
    expect(attr).toBe("dark");
  });
});
