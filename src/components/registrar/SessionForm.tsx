"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { exerciseWeight, formatWeight, getCategory } from "@/domain/catalog";
import { MAX_REPS } from "@/domain/limits";
import { STATION_COUNT, type Catalog, type CategoryId, type Sex, type SessionType } from "@/domain/types";

export interface SessionFormValues {
  date: string;
  type: SessionType;
  categoryId: CategoryId;
  reps: (number | null)[];
  notes: string;
}

interface Row {
  id: string;
  name: string;
  weightKg: number | null;
}

interface SessionFormProps {
  mode: "create" | "edit";
  catalog: Catalog;
  sex: Sex;
  initial: SessionFormValues;
  /** Edit mode shows the exercises and weights snapshotted when the session was created. */
  snapshotRows?: Row[];
  cancelHref: string;
  onSubmit: (values: SessionFormValues) => Promise<void>;
}

const SEX_LABEL: Record<Sex, string> = { male: "hombre", female: "mujer" };

const fieldClass =
  "h-11 rounded-[10px] border border-border bg-surface px-2.5 text-[14px] text-text font-[inherit]";

function parseReps(raw: string): number | null {
  if (raw.trim() === "") return null;
  const n = parseInt(raw, 10);
  return Number.isNaN(n) ? null : Math.min(MAX_REPS, Math.max(0, n));
}

export function SessionForm({
  mode,
  catalog,
  sex,
  initial,
  snapshotRows,
  cancelHref,
  onSubmit,
}: SessionFormProps) {
  const [date, setDate] = useState(initial.date);
  const [type, setType] = useState<SessionType>(initial.type);
  const [categoryId, setCategoryId] = useState<CategoryId>(initial.categoryId);
  const [reps, setReps] = useState<(number | null)[]>(initial.reps);
  const [notes, setNotes] = useState(initial.notes);
  const [pendingCategory, setPendingCategory] = useState<CategoryId | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const notesRef = useRef<HTMLTextAreaElement>(null);

  const category = getCategory(catalog, categoryId);
  const rows: Row[] =
    snapshotRows ??
    (category?.exercises.map((e) => ({
      id: e.id,
      name: e.name,
      weightKg: exerciseWeight(e, sex),
    })) ??
      []);

  const total = reps.reduce<number>((sum, r) => sum + (r ?? 0), 0);
  const missing = reps.filter((r) => r === null).length;

  const setRep = (index: number, value: number | null) =>
    setReps((prev) => prev.map((r, i) => (i === index ? value : r)));

  const requestCategory = (next: CategoryId) => {
    if (next === categoryId) return;
    if (reps.some((r) => r !== null)) setPendingCategory(next);
    else setCategoryId(next);
  };

  const confirmCategory = () => {
    if (pendingCategory) {
      setCategoryId(pendingCategory);
      setReps(Array<number | null>(STATION_COUNT).fill(null));
    }
    setPendingCategory(null);
  };

  const handleEnter = (index: number) => {
    const next = inputRefs.current[index + 1];
    if (next) next.focus();
    else notesRef.current?.focus();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!date) {
      setError("Elige la fecha de la sesión.");
      return;
    }
    if (reps.every((r) => r === null)) {
      setError("Ingresa las repeticiones de al menos una estación.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit({ date, type, categoryId, reps, notes });
    } catch {
      setError("No se pudo guardar la sesión. Intenta de nuevo.");
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-1 flex-col gap-4 lg:grid lg:flex-none lg:grid-cols-[minmax(320px,400px)_1fr] lg:grid-rows-[auto_auto_1fr] lg:items-start lg:gap-x-8"
      noValidate
    >
      {/* Phones: a plain stack. Desktop: left column (details) beside the stations. */}
      <div className="contents lg:col-start-1 lg:row-start-1 lg:flex lg:flex-col lg:gap-4">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="fecha-r" className="text-[12px] text-muted">
            Fecha
          </label>
          <input
            id="fecha-r"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tipo-r" className="text-[12px] text-muted">
            Tipo
          </label>
          <select
            id="tipo-r"
            value={type}
            onChange={(e) => setType(e.target.value as SessionType)}
            className={fieldClass}
          >
            <option value="training">Entrenamiento</option>
            <option value="competition">Competencia</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] text-muted">Categoría</span>
        <CategoryPills
          size="lg"
          value={categoryId}
          disabled={mode === "edit"}
          onChange={(v) => v !== "all" && requestCategory(v)}
        />
        <span className="text-[12px] text-muted">
          {mode === "edit"
            ? "La categoría no se puede cambiar al editar una sesión."
            : `Pesos para ${SEX_LABEL[sex]}, según tu perfil`}
        </span>
      </div>
      </div>

      <ul className="m-0 flex list-none flex-col gap-2 p-0 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:gap-3">
        {rows.map((row, i) => {
          const value = reps[i];
          return (
            <li
              key={row.id}
              className="flex items-center gap-2.5 rounded-[14px] border border-border bg-surface px-3 py-2.5 lg:gap-4 lg:px-5 lg:py-3.5"
            >
              <span className="flex size-[26px] flex-none items-center justify-center rounded-full bg-bg text-[12px] font-semibold text-muted">
                {i + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[14px] font-semibold">{row.name}</span>
                <span className="text-[12px] text-muted">{formatWeight(row.weightKg)}</span>
              </span>
              <button
                type="button"
                disabled={!value}
                onClick={() => setRep(i, Math.max(0, (value ?? 0) - 1))}
                aria-label={`Restar una repetición a ${row.name}`}
                className="pressable hover-border size-11 flex-none rounded-[10px] border border-border bg-bg text-[20px] text-text disabled:opacity-40"
              >
                −
              </button>
              <input
                ref={(el) => {
                  inputRefs.current[i] = el;
                }}
                type="number"
                inputMode="numeric"
                enterKeyHint="next"
                min={0}
                max={MAX_REPS}
                placeholder="0"
                value={value ?? ""}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setRep(i, parseReps(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleEnter(i);
                  }
                }}
                aria-label={`Repeticiones de ${row.name}`}
                className="no-spin tnum font-display box-border h-11 w-12 flex-none rounded-[10px] border border-border bg-bg p-0 text-center text-[18px] font-bold text-text placeholder:text-muted/60"
              />
              <button
                type="button"
                onClick={() => setRep(i, Math.min(MAX_REPS, (value ?? 0) + 1))}
                aria-label={`Sumar una repetición a ${row.name}`}
                className="pressable hover-border size-11 flex-none rounded-[10px] border border-border bg-bg text-[20px] text-text"
              >
                +
              </button>
            </li>
          );
        })}
      </ul>

      <div className="contents lg:col-start-1 lg:row-span-2 lg:row-start-2 lg:flex lg:flex-col lg:gap-4 lg:self-start lg:sticky lg:top-8">
      <div className="rounded-[14px] border border-border bg-surface px-4 py-3.5 lg:order-2">
        <div className="flex items-center justify-between">
          <span className="text-[14px] text-muted">Total</span>
          <span className="font-display tnum text-[28px] font-bold" aria-live="polite">
            {total} reps
          </span>
        </div>
        {missing > 0 && missing < STATION_COUNT && (
          <p className="mt-1 mb-0 text-[12px] text-muted">
            Faltan {missing} {missing === 1 ? "estación" : "estaciones"}: se guardará como
            incompleta y no contará en las gráficas.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5 lg:order-1">
        <label htmlFor="notas-r" className="text-[12px] text-muted">
          Notas (opcional)
        </label>
        <textarea
          id="notas-r"
          ref={notesRef}
          rows={3}
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Cómo te sentiste, qué ajustar..."
          className="resize-y rounded-[10px] border border-border bg-surface p-2.5 text-[14px] text-text font-[inherit]"
        />
      </div>

      {error && (
        <p role="alert" className="m-0 text-[13px] text-negative lg:order-3">
          {error}
        </p>
      )}

      <div className="flex-1 lg:hidden" />
      <div className="flex gap-2.5 lg:order-4">
        <Link
          href={cancelHref}
          className="pressable hover-border flex h-14 flex-1 items-center justify-center rounded-2xl border border-border font-semibold text-text no-underline lg:h-12 lg:rounded-xl"
        >
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={saving}
          className="pressable hover-accent flex h-14 flex-[2] items-center justify-center rounded-2xl bg-accent text-[16px] font-bold text-bg disabled:opacity-60 lg:h-12 lg:rounded-xl"
        >
          {mode === "edit" ? "Guardar cambios" : "Guardar sesión"}
        </button>
      </div>

      </div>

      <ConfirmDialog
        open={pendingCategory !== null}
        title="¿Cambiar de categoría?"
        message="Las repeticiones que ingresaste se borrarán y se cargarán los ejercicios de la nueva categoría."
        confirmLabel="Cambiar"
        onConfirm={confirmCategory}
        onCancel={() => setPendingCategory(null)}
      />
    </form>
  );
}
