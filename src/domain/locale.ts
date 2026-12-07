export const LOCALE_STORAGE_KEY = "ifbb-locale";

export const LOCALES = ["es", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "es";

/** BCP 47 tags handed to `Intl`: es-ES keeps the "10 abr 2026" style, en-GB gives "10 Apr 2026". */
export const INTL_TAGS: Record<Locale, string> = { es: "es-ES", en: "en-GB" };

/** Reads a stored value safely: anything unknown (or missing) is null, meaning "no override". */
export function parseLocale(raw: unknown): Locale | null {
  return LOCALES.find((l) => l === raw) ?? null;
}

/**
 * Picks the active language. A stored override always wins. Otherwise the first browser
 * language that is Spanish or English decides; a browser that only lists other languages gets
 * English (the common fallback); an empty list (unknown) gets the Spanish default.
 */
export function resolveLocale(stored: unknown, browserLanguages: readonly string[]): Locale {
  const override = parseLocale(stored);
  if (override) return override;
  if (browserLanguages.length === 0) return DEFAULT_LOCALE;
  for (const tag of browserLanguages) {
    const primary = tag.toLowerCase().split("-")[0];
    if (primary === "es") return "es";
    if (primary === "en") return "en";
  }
  return "en";
}
