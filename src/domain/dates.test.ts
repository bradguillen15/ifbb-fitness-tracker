import { describe, expect, it } from "vitest";
import { daysBetween, formatDate, formatNumber, isISODate, monthGrid, parseTypedDate, shiftISODate, shiftMonth, todayISO } from "./dates";

describe("formatDate", () => {
  it("formats in Spanish", () => {
    expect(formatDate("2026-04-10", "es")).toBe("10 abr 2026");
    expect(formatDate("2026-01-05", "es")).toBe("5 ene 2026");
  });

  it("formats in English", () => {
    expect(formatDate("2026-04-10", "en")).toBe("10 Apr 2026");
    expect(formatDate("2026-01-05", "en")).toBe("5 Jan 2026");
  });

  it("does not shift the day across time zones", () => {
    expect(formatDate("2026-12-31", "en")).toBe("31 Dec 2026");
  });
});

describe("formatNumber", () => {
  it("uses the decimal comma in Spanish and the point in English", () => {
    expect(formatNumber(12.5, "es")).toBe("12,5");
    expect(formatNumber(12.5, "en")).toBe("12.5");
  });
});

describe("date helpers", () => {
  it("validates ISO dates and counts days", () => {
    expect(isISODate("2026-02-30")).toBe(false);
    expect(isISODate("2026-02-28")).toBe(true);
    expect(daysBetween("2026-04-01", "2026-04-10")).toBe(9);
    expect(todayISO(new Date(2026, 3, 10))).toBe("2026-04-10");
  });
});

describe("parseTypedDate", () => {
  it("accepts ISO and day-first dates, and nothing else", () => {
    expect(parseTypedDate(" 2026-12-03 ")).toBe("2026-12-03");
    expect(parseTypedDate("03/12/2026")).toBe("2026-12-03");
    expect(parseTypedDate("3-12-2026")).toBe("2026-12-03");
    for (const text of ["", "31/02/2026", "12/31/2026", "3/12/26", "mañana"]) expect(parseTypedDate(text)).toBeNull();
  });
});

describe("month grid", () => {
  it("starts each week on Monday and covers April 2026", () => {
    const cells = monthGrid(2026, 4);
    expect(cells).toHaveLength(35);
    expect(cells[0]).toEqual({ iso: "2026-03-30", inMonth: false });
    expect(cells[2]).toEqual({ iso: "2026-04-01", inMonth: true });
    expect(cells[31]).toEqual({ iso: "2026-04-30", inMonth: true });
    expect(cells.at(-1)).toEqual({ iso: "2026-05-03", inMonth: false });
    const [y, m, d] = cells[0].iso.split("-").map(Number);
    expect(new Date(Date.UTC(y, m - 1, d)).getUTCDay()).toBe(1);
  });

  it("shifts days and months across year boundaries", () => {
    expect(shiftISODate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftISODate("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftISODate("not-a-date", 1)).toBe("not-a-date");
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
  });
});
