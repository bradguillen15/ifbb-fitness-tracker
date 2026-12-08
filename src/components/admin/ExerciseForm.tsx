"use client";

import { useId, useState } from "react";
import { parseExerciseWeight } from "@/domain/exercises";
import {
  MAX_EXERCISE_IMAGE_CREDIT_LENGTH,
  MAX_EXERCISE_IMAGE_URL_LENGTH,
  MAX_EXERCISE_NAME_LENGTH,
  MAX_WEIGHT_KG,
} from "@/domain/limits";
import { imageUrlSchema } from "@/data/adminSchema";
import { useI18n } from "@/hooks/useLocale";

export interface ExerciseValues {
  name: string;
  /** Null means body weight. */
  weightMaleKg: number | null;
  weightFemaleKg: number | null;
  /** Optional https photo URL and its credit; empty means no photo. */
  imageUrl?: string | null;
  imageCredit?: string | null;
}

interface ExerciseFormProps {
  initial: ExerciseValues;
  submitLabel: string;
  note?: string;
  /** Resolves true when the change was saved, which closes the form. */
  onSubmit: (values: ExerciseValues) => Promise<boolean>;
  onCancel: () => void;
}

const fieldClass =
  "h-11 w-full min-w-0 rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text font-[inherit]";

/** Name and men/women weights of one exercise. Presentational: saving is up to the parent. */
export function ExerciseForm({ initial, submitLabel, note, onSubmit, onCancel }: ExerciseFormProps) {
  const { t } = useI18n();
  const uid = useId();
  const [name, setName] = useState(initial.name);
  const [male, setMale] = useState(initial.weightMaleKg === null ? "" : String(initial.weightMaleKg));
  const [female, setFemale] = useState(initial.weightFemaleKg === null ? "" : String(initial.weightFemaleKg));
  const [imageUrl, setImageUrl] = useState(initial.imageUrl ?? "");
  const [imageCredit, setImageCredit] = useState(initial.imageCredit ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const trimmed = name.trim();
    if (!trimmed) return setError(t.admin.errorName);
    const weightMaleKg = parseExerciseWeight(male);
    const weightFemaleKg = parseExerciseWeight(female);
    if (weightMaleKg === undefined || weightFemaleKg === undefined) return setError(t.admin.errorWeight(MAX_WEIGHT_KG));
    const url = imageUrlSchema.safeParse(imageUrl);
    if (!url.success) return setError(t.admin.errorImageUrl);
    setError(null);
    setPending(true);
    const saved = await onSubmit({
      name: trimmed,
      weightMaleKg,
      weightFemaleKg,
      imageUrl: url.data ?? null,
      imageCredit: imageCredit.trim() || null,
    });
    // On success the parent closes the form; on failure it stays open for another try.
    if (!saved) setPending(false);
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2.5 py-2">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${uid}-name`} className="text-[12px] text-muted">
          {t.admin.exerciseName}
        </label>
        <input
          id={`${uid}-name`}
          value={name}
          maxLength={MAX_EXERCISE_NAME_LENGTH}
          onChange={(e) => setName(e.target.value)}
          className={fieldClass}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${uid}-male`} className="text-[12px] text-muted">
            {t.admin.weightMale}
          </label>
          <input
            id={`${uid}-male`}
            inputMode="decimal"
            value={male}
            placeholder={t.common.bodyWeight}
            onChange={(e) => setMale(e.target.value)}
            className={`${fieldClass} tnum`}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${uid}-female`} className="text-[12px] text-muted">
            {t.admin.weightFemale}
          </label>
          <input
            id={`${uid}-female`}
            inputMode="decimal"
            value={female}
            placeholder={t.common.bodyWeight}
            onChange={(e) => setFemale(e.target.value)}
            className={`${fieldClass} tnum`}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${uid}-image`} className="text-[12px] text-muted">
          {t.admin.imageUrl}
        </label>
        <input
          id={`${uid}-image`}
          type="url"
          inputMode="url"
          value={imageUrl}
          maxLength={MAX_EXERCISE_IMAGE_URL_LENGTH}
          placeholder="https://"
          onChange={(e) => setImageUrl(e.target.value)}
          className={fieldClass}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${uid}-credit`} className="text-[12px] text-muted">
          {t.admin.imageCredit}
        </label>
        <input
          id={`${uid}-credit`}
          value={imageCredit}
          maxLength={MAX_EXERCISE_IMAGE_CREDIT_LENGTH}
          onChange={(e) => setImageCredit(e.target.value)}
          className={fieldClass}
        />
      </div>
      {note && <p className="m-0 text-[12px] text-muted">{note}</p>}
      {error && (
        <p role="alert" className="m-0 text-[13px] text-negative">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="pressable hover-accent h-11 flex-1 rounded-[10px] bg-accent font-bold text-bg disabled:opacity-60"
        >
          {submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="pressable hover-border h-11 flex-1 rounded-[10px] border border-border font-semibold text-text"
        >
          {t.admin.cancel}
        </button>
      </div>
    </form>
  );
}
