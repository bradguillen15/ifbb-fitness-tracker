import { describe, expect, it } from "vitest";
import { makeSession, repsFor } from "@/test/fixtures";
import { exportReminder } from "./reminder";
import type { AppData } from "./types";

const now = new Date("2026-12-01T12:00:00.000Z");
const withSession: AppData = {
  profile: null,
  sessions: [makeSession("1", "2026-11-01", "oro", repsFor(60))],
  lastExportedAt: null,
};

describe("exportReminder", () => {
  it("stays quiet with no sessions", () => {
    expect(exportReminder({ profile: null, sessions: [], lastExportedAt: null }, now)).toBeNull();
  });
  it("asks when never exported", () => {
    expect(exportReminder(withSession, now)).toBe("never");
  });
  it("asks when the last export is older than 14 days", () => {
    expect(exportReminder({ ...withSession, lastExportedAt: "2026-11-10T12:00:00.000Z" }, now)).toBe("stale");
  });
  it("stays quiet for a recent export (boundary included)", () => {
    expect(exportReminder({ ...withSession, lastExportedAt: "2026-11-17T12:00:00.000Z" }, now)).toBeNull();
    expect(exportReminder({ ...withSession, lastExportedAt: "2026-11-30T12:00:00.000Z" }, now)).toBeNull();
  });
});
