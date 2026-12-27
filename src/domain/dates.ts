import { INTL_TAGS, type Locale } from "./locale";

const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD. */
export function todayISO(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function toUtcDay(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round(toUtcDay(to) - toUtcDay(from));
}

const dateFormats = new Map<Locale, Intl.DateTimeFormat>();

/** "10 abr 2026" (es) or "10 Apr 2026" (en). Calendar dates carry no time zone, so format in UTC. */
export function formatDate(iso: string, locale: Locale): string {
  let format = dateFormats.get(locale);
  if (!format) {
    format = new Intl.DateTimeFormat(INTL_TAGS[locale], {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    dateFormats.set(locale, format);
  }
  const [y, m, d] = iso.split("-").map(Number);
  return format.format(new Date(Date.UTC(y, m - 1, d)));
}

/** Locale-aware number: decimal comma in es, decimal point in en. */
export function formatNumber(value: number, locale: Locale, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(INTL_TAGS[locale], options).format(value);
}

export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

/** A date typed by hand: YYYY-MM-DD or day first (3/12/2026, 03-12-2026). Null when it is not a real date. */
export function parseTypedDate(text: string): string | null {
  const value = text.trim();
  if (isISODate(value)) return value;
  const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value);
  if (!match) return null;
  const iso = `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  return isISODate(iso) ? iso : null;
}

export interface ISODateParts {
  year: number;
  month: number;
  day: number;
}

export interface MonthCell {
  iso: string;
  inMonth: boolean;
}

/** Parts of a real YYYY-MM-DD date, or null when the string is not one. */
export function parseISODate(iso: string): ISODateParts | null {
  if (!isISODate(iso)) return null;
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month, day };
}

export function formatISODate(parts: ISODateParts): string {
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Moves `delta` months. Month is 1–12; December + 1 lands in January of the next year. */
export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

/** Moves a calendar date by whole days. An invalid `iso` is returned unchanged. */
export function shiftISODate(iso: string, days: number): string {
  const parts = parseISODate(iso);
  if (!parts) return iso;
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return formatISODate({
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  });
}

/**
 * Monday-first cells covering `month` (1–12), including the leading and trailing days needed to
 * complete each week. Both app locales (es-ES, en-GB) start the week on Monday.
 */
export function monthGrid(year: number, month: number): MonthCell[] {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const leading = (firstWeekday + 6) % 7;
  const count = Math.ceil((leading + daysInMonth(year, month)) / 7) * 7;
  const start = new Date(Date.UTC(year, month - 1, 1 - leading));
  const cells: MonthCell[] = [];
  for (let i = 0; i < count; i++) {
    const date = new Date(start.getTime() + i * 86_400_000);
    cells.push({
      iso: formatISODate({
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        day: date.getUTCDate(),
      }),
      inMonth: date.getUTCMonth() === month - 1,
    });
  }
  return cells;
}
