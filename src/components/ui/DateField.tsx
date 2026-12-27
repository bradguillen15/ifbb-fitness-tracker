"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  daysInMonth,
  formatDate,
  formatISODate,
  isISODate,
  monthGrid,
  parseISODate,
  parseTypedDate,
  shiftISODate,
  shiftMonth,
  todayISO,
} from "@/domain/dates";
import { INTL_TAGS, type Locale } from "@/domain/locale";
import { useI18n } from "@/hooks/useLocale";

interface DateFieldProps {
  id: string;
  /** Visible label. Omit it only when `ariaLabel` names the field. */
  label?: string;
  ariaLabel?: string;
  /** YYYY-MM-DD. Empty while there is no valid day, so the form can report it. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  className?: string;
}

interface ViewMonth {
  year: number;
  month: number;
}

const inputClass =
  "pointer-coarse:text-[16px] h-11 w-full min-w-0 rounded-[10px] border bg-bg px-3 pr-11 text-[14px] text-text font-[inherit]";

/**
 * Date field with the app's own calendar. The stored value stays YYYY-MM-DD, the same string the
 * native picker used to submit. The input itself always holds that string, so typing and filling it
 * replace a stable value. When it is blurred, a locale date ("10 abr 2026") is drawn on top.
 */
export function DateField({ id, label, ariaLabel, value, onChange, error, className }: DateFieldProps) {
  const { t, locale } = useI18n();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(value);
  const [view, setView] = useState<ViewMonth>(() => monthOf(value));
  const [cursor, setCursor] = useState(value || todayISO());
  const [above, setAbove] = useState(false);
  const [alignEnd, setAlignEnd] = useState(false);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      rootRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${cursor}"]`)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, cursor, view]);

  // The input value stays YYYY-MM-DD (or the in-progress draft). Swapping in the locale date on blur
  // would clear a selection made on focus, so a fill would insert into the old text instead of replacing it.
  // Text that is not a date stays visible, so the user can see what to correct.
  const display = focused ? draft : value || draft;
  const pretty = !focused && isISODate(value) ? formatDate(value, locale) : "";
  const describedBy = error ? `${id}-error` : undefined;

  const close = (focusInput: boolean) => {
    setOpen(false);
    setFocused(false);
    if (focusInput) inputRef.current?.focus();
    else inputRef.current?.blur();
  };

  const selectDay = (iso: string) => {
    setDraft(iso);
    onChange(iso);
    close(false);
  };

  const openCalendar = () => {
    const base = value && isISODate(value) ? value : todayISO();
    setCursor(base);
    setView(monthOf(base));
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect) {
      setAlignEnd(rect.left + 288 > window.innerWidth - 8);
      setAbove(rect.bottom + 360 > window.innerHeight && rect.top > 360);
    }
    setOpen(true);
  };

  const moveCursor = (iso: string) => {
    const parts = parseISODate(iso);
    if (!parts) return;
    setCursor(iso);
    setView((current) =>
      current.year === parts.year && current.month === parts.month ? current : { year: parts.year, month: parts.month },
    );
  };

  const changeMonth = (delta: number) => {
    const parts = parseISODate(cursor) ?? { ...view, day: 1 };
    const next = shiftMonth(parts.year, parts.month, delta);
    const day = Math.min(parts.day, daysInMonth(next.year, next.month));
    moveCursor(formatISODate({ year: next.year, month: next.month, day }));
  };

  return (
    <div
      ref={rootRef}
      className="relative flex flex-col gap-1.5"
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) return;
        setFocused(false);
        setOpen(false);
      }}
    >
      {label ? (
        <label htmlFor={id} className="text-[12px] text-muted">
          {label}
        </label>
      ) : null}
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          value={display}
          placeholder={t.ui.calendar.placeholder}
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-label={label ? undefined : ariaLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onFocus={() => {
            setFocused(true);
            setDraft(value || draft);
          }}
          onChange={(event) => {
            const next = event.target.value;
            setDraft(next);
            onChange(parseTypedDate(next) ?? "");
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && event.altKey) {
              event.preventDefault();
              openCalendar();
            } else if (event.key === "Escape" && open) {
              event.preventDefault();
              setOpen(false);
            }
          }}
          className={`${inputClass} ${pretty ? "text-transparent" : ""} ${error ? "border-negative" : "border-border"} ${className ?? ""}`}
        />
        {pretty ? (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 flex items-center px-3 pr-11 text-[14px] text-text">
            {pretty}
          </span>
        ) : null}
        <button
          type="button"
          aria-label={t.ui.calendar.open}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => (open ? close(true) : openCalendar())}
          className="pressable absolute top-1 right-1 flex size-9 items-center justify-center rounded-lg text-muted select-none touch-manipulation"
        >
          <CalendarIcon />
        </button>
      </div>
      {open && (
        <CalendarPanel
          id={panelId}
          locale={locale}
          value={value}
          cursor={cursor}
          view={view}
          above={above}
          alignEnd={alignEnd}
          onMonth={changeMonth}
          onSelect={selectDay}
          onToday={() => selectDay(todayISO())}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              close(true);
              return;
            }
            const onDay = event.target instanceof HTMLElement && event.target.dataset.iso !== undefined;
            if (event.key === "Enter" && onDay) {
              event.preventDefault();
              selectDay(cursor);
              return;
            }
            if (!onDay) return;
            if (event.key === "PageUp" || event.key === "PageDown") {
              event.preventDefault();
              changeMonth(event.key === "PageUp" ? -1 : 1);
              return;
            }
            const delta =
              event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" ? -7 : event.key === "ArrowDown" ? 7 : 0;
            if (delta !== 0) {
              event.preventDefault();
              moveCursor(shiftISODate(cursor, delta));
            }
          }}
        />
      )}
      {error ? (
        <span id={`${id}-error`} role="alert" className="text-[12px] text-negative">
          {error}
        </span>
      ) : null}
    </div>
  );
}

function monthOf(iso: string): ViewMonth {
  const parts = parseISODate(iso);
  if (parts) return { year: parts.year, month: parts.month };
  const today = parseISODate(todayISO());
  return { year: today?.year ?? 2026, month: today?.month ?? 1 };
}

function CalendarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <rect x="2.25" y="3.25" width="13.5" height="12.5" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2.25 7.25h13.5M6 2v2.5M12 2v2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

interface CalendarPanelProps {
  id: string;
  locale: Locale;
  value: string;
  cursor: string;
  view: ViewMonth;
  above: boolean;
  alignEnd: boolean;
  onMonth: (delta: number) => void;
  onSelect: (iso: string) => void;
  onToday: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void;
}

function CalendarPanel({
  id,
  locale,
  value,
  cursor,
  view,
  above,
  alignEnd,
  onMonth,
  onSelect,
  onToday,
  onKeyDown,
}: CalendarPanelProps) {
  const { t } = useI18n();
  const labels = useCalendarLabels(locale);
  const cells = monthGrid(view.year, view.month);
  const title = labels.month.format(new Date(Date.UTC(view.year, view.month - 1, 1)));
  const today = todayISO();

  return (
    <div
      id={id}
      role="dialog"
      aria-label={title}
      onMouseDown={(event) => event.preventDefault()}
      onKeyDown={onKeyDown}
      style={{
        ["--calendar-origin" as string]: `${above ? "bottom" : "top"} ${alignEnd ? "right" : "left"}`,
      }}
      className={`calendar-pop absolute z-30 w-[272px] rounded-2xl border border-border bg-surface p-3 ${
        above ? "bottom-full mb-1" : "top-full mt-1"
      } ${alignEnd ? "right-0" : "left-0"}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={t.ui.calendar.previousMonth}
          onClick={() => onMonth(-1)}
          className="pressable hover-border flex size-9 items-center justify-center rounded-lg border border-border text-text select-none touch-manipulation"
        >
          <Chevron direction="left" />
        </button>
        <p className="font-display m-0 text-center text-[14px] font-bold">{title}</p>
        <button
          type="button"
          aria-label={t.ui.calendar.nextMonth}
          onClick={() => onMonth(1)}
          className="pressable hover-border flex size-9 items-center justify-center rounded-lg border border-border text-text select-none touch-manipulation"
        >
          <Chevron direction="right" />
        </button>
      </div>
      <div role="grid" aria-label={title} className="grid grid-cols-7">
        {labels.weekdays.map((weekday) => (
          <div key={weekday.long} role="columnheader" aria-label={weekday.long} className="flex h-8 items-center justify-center text-[11px] text-muted">
            {weekday.narrow}
          </div>
        ))}
        {cells.map((cell) => {
          const selected = cell.iso === value;
          const parts = parseISODate(cell.iso);
          return (
            <div key={cell.iso} role="gridcell" className="p-0.5">
              <button
                type="button"
                data-iso={cell.iso}
                tabIndex={cell.iso === cursor ? 0 : -1}
                aria-label={labels.day.format(new Date(Date.UTC(parts?.year ?? view.year, (parts?.month ?? 1) - 1, parts?.day ?? 1)))}
                aria-pressed={selected}
                aria-current={cell.iso === today ? "date" : undefined}
                onClick={() => onSelect(cell.iso)}
                className={`pressable tnum flex h-9 w-full items-center justify-center rounded-lg text-[13px] select-none touch-manipulation ${
                  selected
                    ? "bg-text font-bold text-bg"
                    : cell.iso === today
                      ? "hover-surface font-bold text-accent"
                      : cell.inMonth
                        ? "hover-surface text-text"
                        : "hover-surface text-muted"
                }`}
              >
                {parts?.day}
              </button>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onToday}
        className="pressable hover-border mt-2 flex h-11 w-full items-center justify-center rounded-lg border border-border text-[13px] font-semibold select-none touch-manipulation"
      >
        {t.ui.calendar.today}
      </button>
    </div>
  );
}

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d={direction === "left" ? "M10 3.5 5.5 8 10 12.5" : "M6 3.5 10.5 8 6 12.5"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface WeekdayLabel {
  narrow: string;
  long: string;
}

function useCalendarLabels(locale: Locale) {
  const tag = INTL_TAGS[locale];
  return useMemo(() => {
    const narrow = new Intl.DateTimeFormat(tag, { weekday: "narrow", timeZone: "UTC" });
    const long = new Intl.DateTimeFormat(tag, { weekday: "long", timeZone: "UTC" });
    const monday = Date.UTC(2024, 0, 1);
    const weekdays: WeekdayLabel[] = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday + index * 86_400_000);
      return { narrow: narrow.format(date), long: long.format(date) };
    });
    return {
      weekdays,
      month: new Intl.DateTimeFormat(tag, { month: "long", year: "numeric", timeZone: "UTC" }),
      day: new Intl.DateTimeFormat(tag, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
    };
  }, [tag]);
}
