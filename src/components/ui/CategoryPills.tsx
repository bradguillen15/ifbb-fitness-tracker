import { CATEGORY_IDS, CATEGORY_LABELS } from "@/domain/catalog";
import type { CategoryId } from "@/domain/types";

type Value = CategoryId | "all";

const COLOR: Record<Value, string> = {
  all: "var(--text)",
  bronce: "var(--bronce)",
  plata: "var(--plata)",
  oro: "var(--oro)",
};

interface CategoryPillsProps {
  value: Value;
  onChange: (value: Value) => void;
  /** Adds the "Todas" pill (Home, Historial). */
  includeAll?: boolean;
  /** 44px pills used by the session form, 40px elsewhere. */
  size?: "md" | "lg";
  disabled?: boolean;
  ariaLabel?: string;
}

export function CategoryPills({
  value,
  onChange,
  includeAll = false,
  size = "md",
  disabled = false,
  ariaLabel = "Categoría",
}: CategoryPillsProps) {
  const options: { id: Value; label: string }[] = [
    ...(includeAll ? [{ id: "all" as const, label: "Todas" }] : []),
    ...CATEGORY_IDS.map((id) => ({ id, label: CATEGORY_LABELS[id] })),
  ];
  const sizeClass = size === "lg" ? "h-11 rounded-[22px] text-[14px]" : "h-11 rounded-[20px] text-[13px]";

  return (
    <div role="group" aria-label={ariaLabel} className="flex gap-2">
      {options.map((option) => {
        const on = value === option.id;
        const color = COLOR[option.id];
        const borderColor = option.id === "all" && !on ? "var(--border)" : color;
        return (
          <button
            key={option.id}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            onClick={() => onChange(option.id)}
            className={`pressable flex-1 border font-semibold disabled:opacity-50 ${sizeClass}`}
            style={{
              borderColor,
              background: on ? color : "transparent",
              color: on ? "var(--bg)" : color,
            }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
