"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DateField } from "@/components/ui/DateField";
import { exerciseWeight, formatWeight, getCategory } from "@/domain/catalog";
import { MAX_REPS } from "@/domain/limits";
import { useLinkableTeamSessions } from "@/hooks/useLinkableTeamSessions";
import type { LinkableTeamSession } from "@/server/data/teamsRepository";
import { useI18n } from "@/hooks/useLocale";
import { STATION_COUNT, type Catalog, type CategoryId, type Sex, type SessionType } from "@/domain/types";

/** The save failed because the category's exercises changed; the form already shows the new ones. */
export class CatalogChangedError extends Error {}

export interface SessionFormValues {
  date: string;
  type: SessionType;
  categoryId: CategoryId;
  reps: (number | null)[];
  notes: string;
  /** Team session this personal session should count for (same date). */
  teamSessionId?: string;
  /** The user cleared the team selector, so an existing association should be removed. */
  unlinkTeam?: boolean;
}

interface Row {
  id: string;
  name: string;
  weightKg: number | null;
  /** Optional photo shown on the station card. */
  imageUrl?: string | null;
  imageCredit?: string | null;
}

interface SessionFormProps {
  mode: "create" | "edit";
  catalog: Catalog;
  sex: Sex;
  initial: SessionFormValues;
  /** Edit mode shows the exercises and weights snapshotted when the session was created. */
  snapshotRows?: Row[];
  cancelHref: string;
  /** Offer the team selector (signed-in users). The association is the team session on this date. */
  teamLinking?: boolean;
  /** Team session this session is already associated with, when editing. */
  linkedTeamSessionId?: string | null;
  onSubmit: (values: SessionFormValues) => Promise<void>;
}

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
  teamLinking = false,
  linkedTeamSessionId = null,
  onSubmit,
}: SessionFormProps) {
  const { t, locale } = useI18n();
  // Null until the user picks one (or starts typing reps): the defaults then follow the current
  // day and profile, because this route stays alive between visits.
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const date = pickedDate ?? initial.date;
  const [type, setType] = useState<SessionType>(initial.type);
  const [pickedCategory, setPickedCategory] = useState<CategoryId | null>(null);
  const categoryId = pickedCategory ?? initial.categoryId;
  const [reps, setReps] = useState<(number | null)[]>(initial.reps);
  const [notes, setNotes] = useState(initial.notes);
  const [pickedTeamSession, setPickedTeamSession] = useState("");
  const [teamTouched, setTeamTouched] = useState(false);
  const [pendingCategory, setPendingCategory] = useState<CategoryId | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const notesRef = useRef<HTMLTextAreaElement>(null);

  const { hasTeams, options: teamOptions } = useLinkableTeamSessions(teamLinking, date);
  // Until the user touches the selector, an edit keeps the association already saved. A pick that
  // is not one of this date's team sessions falls back to "no team".
  const chosen = teamTouched ? pickedTeamSession : (linkedTeamSessionId ?? "");
  const teamSessionId = teamOptions.some((o) => o.id === chosen) ? chosen : "";

  const category = getCategory(catalog, categoryId);
  const rows: Row[] =
    snapshotRows ??
    (category?.exercises.map((e) => ({
      id: e.id,
      name: e.name,
      weightKg: exerciseWeight(e, sex),
    })) ??
      []);
  // Snapshot rows keep the recorded name and weight; the photo always comes from the live catalog.
  const photos = new Map(
    catalog.categories.flatMap((c) => c.exercises).map((e) => [e.id, e] as const),
  );

  const total = reps.reduce<number>((sum, r) => sum + (r ?? 0), 0);
  const missing = reps.filter((r) => r === null).length;

  const setRep = (index: number, value: number | null) => {
    // These reps belong to the day and category on screen.
    setPickedDate(date);
    setPickedCategory(categoryId);
    setReps((prev) => prev.map((r, i) => (i === index ? value : r)));
  };

  const requestCategory = (next: CategoryId) => {
    if (next === categoryId) return;
    if (reps.some((r) => r !== null)) setPendingCategory(next);
    else setPickedCategory(next);
  };

  const confirmCategory = () => {
    if (pendingCategory) {
      setPickedCategory(pendingCategory);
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
      setError(t.registrar.errorDate);
      return;
    }
    if (reps.every((r) => r === null)) {
      setError(t.registrar.errorReps);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        date,
        type,
        categoryId,
        reps,
        notes,
        ...(teamSessionId ? { teamSessionId } : {}),
        ...(teamLinking && teamTouched && !teamSessionId ? { unlinkTeam: true } : {}),
      });
    } catch (error) {
      setError(error instanceof CatalogChangedError ? t.registrar.errorCatalogChanged : t.registrar.errorSave);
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
        <DateField id="fecha-r" label={t.registrar.date} value={date} onChange={setPickedDate} className="bg-surface" />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tipo-r" className="text-[12px] text-muted">
            {t.registrar.type}
          </label>
          <select
            id="tipo-r"
            value={type}
            onChange={(e) => setType(e.target.value as SessionType)}
            className={fieldClass}
          >
            <option value="training">{t.registrar.training}</option>
            <option value="competition">{t.registrar.competition}</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] text-muted">{t.registrar.category}</span>
        <CategoryPills
          size="lg"
          value={categoryId}
          disabled={mode === "edit"}
          onChange={(v) => v !== "all" && requestCategory(v)}
        />
        <span className="text-[12px] text-muted">
          {mode === "edit"
            ? t.registrar.categoryLocked
            : t.registrar.weightsFor(sex === "male" ? t.sex.maleLower : t.sex.femaleLower)}
        </span>
      </div>

      {hasTeams && teamOptions.length === 0 && (
        <p className="m-0 text-[13px] text-muted">{t.teams.formLinkNoMatch}</p>
      )}
      {teamOptions.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="equipo-r" className="text-[12px] text-muted">
            {t.teams.formLink}
          </label>
          <select
            id="equipo-r"
            value={teamSessionId}
            aria-describedby="equipo-r-hint"
            onChange={(e) => {
              setTeamTouched(true);
              setPickedTeamSession(e.target.value);
            }}
            className={fieldClass}
          >
            <option value="">{t.teams.formLinkNone}</option>
            {teamOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {teamChoiceLabel(option, teamOptions, t.teams.formLinkOption)}
              </option>
            ))}
          </select>
          <p id="equipo-r-hint" className="m-0 text-[12px] text-muted">
            {t.teams.formLinkHint}
          </p>
        </div>
      )}
      </div>

      <ul className="m-0 flex list-none flex-col gap-2 p-0 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:gap-3">
        {rows.map((row, i) => {
          const value = reps[i];
          return (
            <li
              key={row.id}
              className="flex flex-wrap items-center gap-2.5 rounded-[14px] border border-border bg-surface px-3 py-2.5 lg:gap-4 lg:px-5 lg:py-3.5"
            >
              <span className="flex size-[26px] flex-none items-center justify-center rounded-full bg-bg text-[12px] font-semibold text-muted">
                {i + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[14px] font-semibold">{row.name}</span>
                <span className="text-[12px] text-muted">{formatWeight(row.weightKg, locale, t.common.bodyWeight)}</span>
              </span>
              <button
                type="button"
                disabled={!value}
                onClick={() => setRep(i, Math.max(0, (value ?? 0) - 1))}
                aria-label={t.registrar.subtractRep(row.name)}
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
                aria-label={t.registrar.repsOf(row.name)}
                className="no-spin tnum font-display box-border h-11 w-12 flex-none rounded-[10px] border border-border bg-bg p-0 text-center text-[18px] font-bold text-text placeholder:text-muted/60"
              />
              <button
                type="button"
                onClick={() => setRep(i, Math.min(MAX_REPS, (value ?? 0) + 1))}
                aria-label={t.registrar.addRep(row.name)}
                className="pressable hover-border size-11 flex-none rounded-[10px] border border-border bg-bg text-[20px] text-text"
              >
                +
              </button>
              {photos.get(row.id)?.imageUrl && (
                <figure className="m-0 flex w-full flex-col gap-1">
                  {/* Plain img: admins pick arbitrary hosts, which next/image would have to allow-list. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photos.get(row.id)?.imageUrl ?? undefined}
                    alt={row.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="aspect-[16/9] w-full rounded-[10px] bg-bg object-cover"
                  />
                  {photos.get(row.id)?.imageCredit && (
                    <figcaption className="text-[11px] text-muted">{photos.get(row.id)?.imageCredit}</figcaption>
                  )}
                </figure>
              )}
            </li>
          );
        })}
      </ul>

      <div className="contents lg:col-start-1 lg:row-span-2 lg:row-start-2 lg:flex lg:flex-col lg:gap-4 lg:self-start lg:sticky lg:top-8">
      <div className="rounded-[14px] border border-border bg-surface px-4 py-3.5 lg:order-2">
        <div className="flex items-center justify-between">
          <span className="text-[14px] text-muted">{t.registrar.total}</span>
          <span className="font-display tnum text-[28px] font-bold" aria-live="polite">
            {t.common.reps(total)}
          </span>
        </div>
        {missing > 0 && missing < STATION_COUNT && (
          <p className="mt-1 mb-0 text-[12px] text-muted">
            {t.registrar.missing(missing)}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5 lg:order-1">
        <label htmlFor="notas-r" className="text-[12px] text-muted">
          {t.registrar.notes}
        </label>
        <textarea
          id="notas-r"
          ref={notesRef}
          rows={3}
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t.registrar.notesPlaceholder}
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
          {t.registrar.cancel}
        </Link>
        <button
          type="submit"
          disabled={saving}
          className="pressable hover-accent flex h-14 flex-[2] items-center justify-center rounded-2xl bg-accent text-[16px] font-bold text-bg disabled:opacity-60 lg:h-12 lg:rounded-xl"
        >
          {mode === "edit" ? t.registrar.saveChanges : t.registrar.saveSession}
        </button>
      </div>

      </div>

      <ConfirmDialog
        open={pendingCategory !== null}
        title={t.registrar.changeCategoryTitle}
        message={t.registrar.changeCategoryMessage}
        confirmLabel={t.registrar.change}
        onConfirm={confirmCategory}
        onCancel={() => setPendingCategory(null)}
      />
    </form>
  );
}

/** The team name is enough when that team has one session that day; otherwise the session name separates them. */
function teamChoiceLabel(
  option: LinkableTeamSession,
  options: LinkableTeamSession[],
  format: (team: string, name: string | null) => string,
): string {
  const shared = options.some((other) => other.id !== option.id && other.teamId === option.teamId);
  return shared ? format(option.teamName, option.name) : option.teamName;
}
