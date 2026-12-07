export const THEME_STORAGE_KEY = "ifbb-theme";

export const THEME_PREFERENCES = ["light", "dark"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

/** The app's original look. Used when nothing valid is stored. */
export const DEFAULT_THEME_PREFERENCE: ThemePreference = "dark";

/**
 * Reads a stored value safely. Anything unknown or missing falls back to dark, which also
 * migrates the retired "system" value (there is no OS-following mode any more).
 */
export function parseThemePreference(raw: unknown): ThemePreference {
  return THEME_PREFERENCES.find((p) => p === raw) ?? DEFAULT_THEME_PREFERENCE;
}
