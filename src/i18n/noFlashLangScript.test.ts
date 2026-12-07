import { describe, expect, it } from "vitest";
import { LOCALE_STORAGE_KEY, resolveLocale } from "@/domain/locale";
import { NO_FLASH_LANG_SCRIPT } from "./noFlashLangScript";

function run(stored: string | null, languages: string[]): string | null {
  let lang: string | null = null;
  const fakeNavigator = { languages, language: languages[0] };
  const fakeDocument = { documentElement: { setAttribute: (_: string, v: string) => (lang = v) } };
  const fakeStorage = { getItem: (k: string) => (k === LOCALE_STORAGE_KEY ? stored : null) };
  new Function("navigator", "document", "localStorage", NO_FLASH_LANG_SCRIPT)(fakeNavigator, fakeDocument, fakeStorage);
  return lang;
}

describe("NO_FLASH_LANG_SCRIPT", () => {
  it("matches resolveLocale for every stored value and browser language list", () => {
    for (const stored of [null, "es", "en", "junk"]) {
      for (const languages of [[], ["es-MX"], ["en-US", "es"], ["fr-FR"], ["fr", "es-ES"]]) {
        expect(run(stored, languages)).toBe(resolveLocale(stored, languages));
      }
    }
  });

  it("falls back to Spanish when storage and navigator both fail", () => {
    let lang: string | null = null;
    const boom = () => {
      throw new Error("blocked");
    };
    new Function("navigator", "document", "localStorage", NO_FLASH_LANG_SCRIPT)(
      {
        get languages() {
          return boom();
        },
      },
      { documentElement: { setAttribute: (_: string, v: string) => (lang = v) } },
      { getItem: boom },
    );
    expect(lang).toBe("es");
  });
});
