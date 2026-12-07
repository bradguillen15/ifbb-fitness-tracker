"use client";

import { useState } from "react";
import { formatWeight } from "@/domain/catalog";
import type { CatalogCategory, CatalogExercise } from "@/domain/types";
import { useI18n } from "@/hooks/useLocale";
import { ExerciseForm, type ExerciseValues } from "./ExerciseForm";

interface CategoryCardProps {
  category: CatalogCategory;
  /** True while any admin request is running: controls are disabled to avoid racing edits. */
  busy: boolean;
  onEdit: (exercise: CatalogExercise, values: ExerciseValues) => Promise<boolean>;
  onReplace: (exercise: CatalogExercise, values: ExerciseValues) => Promise<boolean>;
  onMove: (exercise: CatalogExercise, direction: -1 | 1) => Promise<void>;
  onTiebreak: (exerciseId: string) => Promise<void>;
}

const smallButton = "pressable hover-border h-11 rounded-[10px] px-3 text-[13px] text-text disabled:opacity-40";

/** One category: its stations in order, with edit, replace, reorder and the tie-break choice. */
export function CategoryCard({ category, busy, onEdit, onReplace, onMove, onTiebreak }: CategoryCardProps) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState<{ id: string; mode: "edit" | "replace" } | null>(null);
  const rowStyle = { borderBottomColor: "var(--divider-soft)" };
  const tiebreakId = `tiebreak-${category.id}`;

  return (
    <section
      aria-label={t.admin.categoryLabel(category.name)}
      className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4"
    >
      <h2 className="font-display m-0 text-[18px] font-bold">{category.name}</h2>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={tiebreakId} className="text-[12px] text-muted">
          {t.admin.tiebreak}
        </label>
        <select
          id={tiebreakId}
          value={category.tiebreakExerciseId}
          disabled={busy}
          onChange={(e) => void onTiebreak(e.target.value)}
          className="h-11 rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text font-[inherit]"
        >
          {category.exercises.map((e) => (
            <option key={e.id} value={e.id}>
              {e.order}. {e.name}
            </option>
          ))}
        </select>
      </div>

      <ol aria-label={t.admin.exercisesOf(category.name)} className="m-0 flex list-none flex-col p-0">
        {category.exercises.map((exercise, index) => {
          const mode = open?.id === exercise.id ? open.mode : null;
          return (
            <li key={exercise.id} className="flex flex-col border-b py-1" style={rowStyle}>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <div className="min-w-0 flex-1 py-1">
                  <p className="m-0 text-[14px] font-semibold">
                    {exercise.order}. {exercise.name}
                  </p>
                  <p className="tnum m-0 text-[12px] text-muted">
                    {t.admin.weights(
                      formatWeight(exercise.weightMaleKg, locale, t.common.bodyWeight),
                      formatWeight(exercise.weightFemaleKg, locale, t.common.bodyWeight),
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center">
                  <button
                    type="button"
                    aria-label={t.admin.moveUpOf(exercise.name)}
                    disabled={busy || index === 0}
                    onClick={() => void onMove(exercise, -1)}
                    className={smallButton}
                  >
                    {t.admin.moveUp}
                  </button>
                  <button
                    type="button"
                    aria-label={t.admin.moveDownOf(exercise.name)}
                    disabled={busy || index === category.exercises.length - 1}
                    onClick={() => void onMove(exercise, 1)}
                    className={smallButton}
                  >
                    {t.admin.moveDown}
                  </button>
                  <button
                    type="button"
                    aria-label={t.admin.editOf(exercise.name)}
                    disabled={busy}
                    onClick={() => setOpen({ id: exercise.id, mode: "edit" })}
                    className={smallButton}
                  >
                    {t.admin.edit}
                  </button>
                  <button
                    type="button"
                    aria-label={t.admin.replaceOf(exercise.name)}
                    disabled={busy}
                    onClick={() => setOpen({ id: exercise.id, mode: "replace" })}
                    className={`${smallButton} text-negative`}
                  >
                    {t.admin.replace}
                  </button>
                </div>
              </div>
              {mode === "edit" && (
                <ExerciseForm
                  initial={exercise}
                  submitLabel={t.admin.saveChanges}
                  note={t.admin.editNote}
                  onSubmit={async (values) => {
                    const saved = await onEdit(exercise, values);
                    if (saved) setOpen(null);
                    return saved;
                  }}
                  onCancel={() => setOpen(null)}
                />
              )}
              {mode === "replace" && (
                <ExerciseForm
                  initial={{ name: "", weightMaleKg: exercise.weightMaleKg, weightFemaleKg: exercise.weightFemaleKg }}
                  submitLabel={t.admin.replaceSubmit}
                  note={t.admin.replaceNote}
                  onSubmit={async (values) => {
                    const saved = await onReplace(exercise, values);
                    if (saved) setOpen(null);
                    return saved;
                  }}
                  onCancel={() => setOpen(null)}
                />
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
