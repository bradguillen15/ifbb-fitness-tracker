"use client";

import { useState } from "react";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { SexPicker } from "@/components/ui/SexPicker";
import type { CategoryId, Profile, Sex } from "@/domain/types";
import { useI18n } from "@/hooks/useLocale";

/** Shown the first time someone registers a session without a local profile. */
export function ProfileSetupForm({ onSave }: { onSave: (profile: Profile) => Promise<void> }) {
  const { t } = useI18n();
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
        <p className="font-display m-0 text-[18px] font-bold">{t.registrar.setupTitle}</p>
        <p className="mt-1 mb-0 text-[13px] text-muted">
          {t.registrar.setupBody}
        </p>
      </div>

      <SexPicker value={sex} onChange={setSex} hint={null} inset />

      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] text-muted">{t.registrar.mainCategory}</span>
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
        {t.registrar.continue}
      </button>
    </form>
  );
}
