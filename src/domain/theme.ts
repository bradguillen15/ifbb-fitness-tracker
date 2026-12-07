export const THEME_STORAGE_KEY = "ifbb-theme";

export const THEME_PREFERENCES = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type ResolvedTheme = "light" | "dark";

export const DEFAULT_THEME_PREFERENCE: ThemePreference = "system";

/** Reads a stored value safely: anything unknown (or missing) falls back to "system". */
export function parseThemePreference(raw: unknown): ThemePreference {
  return THEME_PREFERENCES.find((p) => p === raw) ?? DEFAULT_THEME_PREFERENCE;
}

/** "system" follows the OS; an explicit choice always wins. */
export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === "system") return systemPrefersDark ? "dark" : "light";
  return preference;
}
