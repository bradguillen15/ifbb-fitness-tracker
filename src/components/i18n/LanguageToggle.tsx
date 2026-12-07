"use client";

import { useI18n } from "@/hooks/useLocale";
import { LOCALES } from "@/domain/locale";

/** Language picker (Spanish, English) as an accessible radio group, next to the theme toggle. */
export function LanguageToggle() {
  const { locale, t, setLocale } = useI18n();
  return (
    <div role="radiogroup" aria-label={t.language.label} className="flex flex-col gap-1.5 px-2">
      <p className="m-0 text-[12px] text-muted" aria-hidden="true">
        {t.language.label}
      </p>
      <div className="flex gap-1 rounded-[10px] border border-border p-1">
        {LOCALES.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            lang={value}
            aria-checked={locale === value}
            onClick={() => setLocale(value)}
            className={`pressable hover-surface min-h-9 flex-1 rounded-[7px] px-2 text-[13px] text-text ${
              locale === value ? "bg-border font-semibold" : ""
            }`}
          >
            {t.language[value]}
          </button>
        ))}
      </div>
    </div>
  );
}
