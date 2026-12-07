"use client";

import type { Sex } from "@/domain/types";
import { useI18n } from "@/hooks/useLocale";

interface SexPickerProps {
  value: Sex | null;
  onChange: (value: Sex) => void;
  error?: string;
  /** Helper text under the toggle; `null` hides it. */
  hint?: string | null;
  /** Use the page background instead of the surface one (for pickers inside a card). */
  inset?: boolean;
}

/** Two-way toggle used where the sex defines the exercise weights. */
export function SexPicker({
  value,
  onChange,
  error,
  hint: hintProp,
  inset = false,
}: SexPickerProps) {
  const { t } = useI18n();
  const hint = hintProp === undefined ? t.sex.hint : hintProp;
  return (
    <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
      <legend className="mb-1.5 p-0 text-[12px] text-muted">{t.sex.label}</legend>
      <div className="flex gap-2">
        {(["male", "female"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={`pressable h-11 flex-1 rounded-[10px] border font-semibold ${
              value === option
                ? "border-text bg-text text-bg"
                : inset
                  ? "hover-border border-border bg-bg text-text"
                  : "hover-border border-border bg-surface text-text lg:bg-bg"
            }`}
          >
            {t.sex[option]}
          </button>
        ))}
      </div>
      {error ? (
        <span role="alert" className="text-[12px] text-negative">
          {error}
        </span>
      ) : hint ? (
        <span className="text-[12px] text-muted">{hint}</span>
      ) : null}
    </fieldset>
  );
}
