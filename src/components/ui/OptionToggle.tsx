"use client";

interface OptionToggleProps<T extends string> {
  label: string;
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (value: T) => void;
  hint?: string;
  disabled?: boolean;
  /** Use the page background instead of the surface one (for toggles inside a card). */
  inset?: boolean;
}

/** Row of mutually exclusive options in the style of SexPicker, for filters and small enums. */
export function OptionToggle<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
  disabled = false,
  inset = false,
}: OptionToggleProps<T>) {
  return (
    <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
      <legend className="mb-1.5 p-0 text-[12px] text-muted">{label}</legend>
      <div className="flex gap-2">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            disabled={disabled}
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
            className={`pressable h-11 flex-1 rounded-[10px] border font-semibold disabled:opacity-50 ${
              value === option.id
                ? "border-text bg-text text-bg"
                : inset
                  ? "hover-border border-border bg-bg text-text"
                  : "hover-border border-border bg-surface text-text lg:bg-bg"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      {hint ? <span className="text-[12px] text-muted">{hint}</span> : null}
    </fieldset>
  );
}
