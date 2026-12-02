"use client";

import { useState } from "react";
import { CategoryPills } from "@/components/ui/CategoryPills";
import type { CategoryId, Profile, Sex } from "@/domain/types";

/** Shown the first time someone registers a session without a local profile. */
export function ProfileSetupForm({ onSave }: { onSave: (profile: Profile) => Promise<void> }) {
  const [sex, setSex] = useState<Sex | null>(null);
  const [mainCategory, setMainCategory] = useState<CategoryId>("bronce");
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!sex || saving) return;
    setSaving(true);
    try {
      await onSave({ name: "", sex, mainCategory, bodyWeights: [] });
    } catch {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 lg:mx-auto lg:w-full lg:max-w-[480px] lg:p-8"
    >
      <div>
        <p className="font-display m-0 text-[18px] font-bold">Antes de empezar</p>
        <p className="mt-1 mb-0 text-[13px] text-muted">
          Los pesos de cada ejercicio dependen de tu sexo. Puedes cambiarlo después en Perfil.
        </p>
      </div>

      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="mb-1.5 p-0 text-[12px] text-muted">Sexo</legend>
        <div className="flex gap-2">
          {(
            [
              ["male", "Hombre"],
              ["female", "Mujer"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={sex === value}
              onClick={() => setSex(value)}
              className={`pressable h-11 flex-1 rounded-[10px] border font-semibold ${
                sex === value
                  ? "border-text bg-text text-bg"
                  : "hover-border border-border bg-bg text-text"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] text-muted">Categoría principal</span>
        <CategoryPills
          size="lg"
          value={mainCategory}
          onChange={(v) => v !== "all" && setMainCategory(v)}
        />
      </div>

      <button
        type="submit"
        disabled={!sex || saving}
        className="pressable hover-accent h-12 rounded-xl bg-accent font-bold text-bg disabled:opacity-50"
      >
        Continuar
      </button>
    </form>
  );
}
