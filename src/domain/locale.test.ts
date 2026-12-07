import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, parseLocale, resolveLocale } from "./locale";

describe("parseLocale", () => {
  it("accepts the supported locales and rejects anything else", () => {
    expect(parseLocale("es")).toBe("es");
    expect(parseLocale("en")).toBe("en");
    expect(parseLocale("fr")).toBeNull();
    expect(parseLocale(null)).toBeNull();
    expect(parseLocale(undefined)).toBeNull();
  });
});

describe("resolveLocale", () => {
  it("lets a stored override beat the browser language", () => {
    expect(resolveLocale("en", ["es-MX"])).toBe("en");
    expect(resolveLocale("es", ["en-US"])).toBe("es");
  });

  it("ignores a junk stored value and uses the browser language", () => {
    expect(resolveLocale("klingon", ["en-US"])).toBe("en");
  });

  it("maps any Spanish variant to Spanish and any English variant to English", () => {
    expect(resolveLocale(null, ["es-AR"])).toBe("es");
    expect(resolveLocale(null, ["ES"])).toBe("es");
    expect(resolveLocale(null, ["en-GB"])).toBe("en");
  });

  it("uses the first Spanish or English entry of the preference list", () => {
    expect(resolveLocale(null, ["fr-FR", "es-ES", "en-US"])).toBe("es");
    expect(resolveLocale(null, ["en-US", "es-ES"])).toBe("en");
  });

  it("falls back to English for other languages and Spanish when unknown", () => {
    expect(resolveLocale(null, ["fr-FR", "de"])).toBe("en");
    expect(resolveLocale(null, [])).toBe(DEFAULT_LOCALE);
  });
});
