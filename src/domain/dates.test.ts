import { describe, expect, it } from "vitest";
import { daysBetween, formatDate, formatNumber, isISODate, todayISO } from "./dates";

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
