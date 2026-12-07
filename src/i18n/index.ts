import type { Locale } from "@/domain/locale";
import { en } from "./en";
import { es } from "./es";

/** The shape of the Spanish dictionary: every language must provide exactly these keys. */
export type Dictionary = typeof es;

export const DICTIONARIES: Record<Locale, Dictionary> = { es, en };

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}
