"use client";

import { useTheme } from "@/hooks/useTheme";
import type { ThemePreference } from "@/domain/theme";

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "Sistema" },
  { value: "light", label: "Claro" },
  { value: "dark", label: "Oscuro" },
];

/** Three-way theme picker (system, light, dark) as an accessible radio group. */
export function ThemeToggle() {
  const { preference, setPreference } = useTheme();
  return (
    <div role="radiogroup" aria-label="Tema" className="flex flex-col gap-1.5 px-2">
      <p className="m-0 text-[12px] text-muted" aria-hidden="true">
        Tema
      </p>
      <div className="flex gap-1 rounded-[10px] border border-border p-1">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={preference === o.value}
            onClick={() => setPreference(o.value)}
            className={`pressable hover-surface min-h-9 flex-1 rounded-[7px] px-2 text-[13px] text-text ${
              preference === o.value ? "bg-border font-semibold" : ""
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
