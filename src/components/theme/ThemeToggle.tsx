"use client";

import { useTheme } from "@/hooks/useTheme";
import { useI18n } from "@/hooks/useLocale";
import type { ThemePreference } from "@/domain/theme";

const OPTIONS: ThemePreference[] = ["light", "dark"];

/** Two-way theme picker (light, dark) as an accessible radio group. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-label={t.theme.label} className="flex flex-col gap-1.5 px-2">
      <p className="m-0 text-[12px] text-muted" aria-hidden="true">
        {t.theme.label}
      </p>
      <div className="flex gap-1 rounded-[10px] border border-border p-1">
        {OPTIONS.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={theme === value}
            onClick={() => setTheme(value)}
            className={`pressable hover-surface min-h-9 flex-1 rounded-[7px] px-2 text-[13px] text-text ${
              theme === value ? "bg-border font-semibold" : ""
            }`}
          >
            {t.theme[value]}
          </button>
        ))}
      </div>
    </div>
  );
}
