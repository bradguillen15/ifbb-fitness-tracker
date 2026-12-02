import { describe, expect, it } from "vitest";
import { makeSession, repsFor } from "@/test/fixtures";
import type { AppData, Profile } from "@/domain/types";
import { buildExportFile, exportFileName, parseImport } from "./exportFile";
import {
  LocalStorageRepository,
  STORAGE_KEY,
  createMemoryStorage,
} from "./localStorageRepository";
import { AppStore } from "./store";

const profile: Profile = {
  name: "Ana",
  sex: "female",
  mainCategory: "plata",
  bodyWeights: [{ date: "2026-11-01", kg: 61.5 }],
};

describe("LocalStorageRepository", () => {
  it("starts empty", async () => {
    const repo = new LocalStorageRepository(createMemoryStorage());
    expect(await repo.load()).toEqual({ profile: null, sessions: [], lastExportedAt: null });
  });

  it("round-trips profile, sessions and export timestamp", async () => {
    const storage = createMemoryStorage();
    const repo = new LocalStorageRepository(storage);
    const s1 = makeSession("1", "2026-11-01", "plata", repsFor(120));
    const s2 = makeSession("2", "2026-11-08", "plata", repsFor(130));
    await repo.saveProfile(profile);
    await repo.upsertSession(s1);
    await repo.upsertSession(s2);
    await repo.setLastExportedAt("2026-11-09T10:00:00.000Z");

    const again = await new LocalStorageRepository(storage).load();
    expect(again.profile).toEqual(profile);
    expect(again.sessions).toEqual([s1, s2]);
    expect(again.lastExportedAt).toBe("2026-11-09T10:00:00.000Z");
  });

  it("upserts by id and deletes", async () => {
    const repo = new LocalStorageRepository(createMemoryStorage());
    const s = makeSession("1", "2026-11-01", "oro", repsFor(60));
    await repo.upsertSession(s);
    await repo.upsertSession({ ...s, notes: "edited" });
    expect((await repo.load()).sessions).toHaveLength(1);
    expect((await repo.load()).sessions[0].notes).toBe("edited");
    await repo.deleteSession("1");
    expect((await repo.load()).sessions).toHaveLength(0);
  });

  it("replaceData keeps lastExportedAt", async () => {
    const repo = new LocalStorageRepository(createMemoryStorage());
    await repo.setLastExportedAt("2026-11-09T10:00:00.000Z");
    await repo.replaceData({ profile, sessions: [makeSession("9", "2026-11-01", "oro", repsFor(60))] });
    const data = await repo.load();
    expect(data.sessions).toHaveLength(1);
    expect(data.lastExportedAt).toBe("2026-11-09T10:00:00.000Z");
  });

  it("recovers from corrupted storage", async () => {
    const storage = createMemoryStorage();
    storage.setItem(STORAGE_KEY, "{not json");
    expect((await new LocalStorageRepository(storage).load()).sessions).toEqual([]);
    storage.setItem(STORAGE_KEY, JSON.stringify({ profile: 3 }));
    expect((await new LocalStorageRepository(storage).load()).profile).toBeNull();
  });
});

describe("AppStore", () => {
  it("is loading until subscribed, then ready; mutations persist", async () => {
    const storage = createMemoryStorage();
    const store = new AppStore(new LocalStorageRepository(storage));
    expect(store.getSnapshot().status).toBe("loading");
    expect(store.getServerSnapshot().status).toBe("loading");
    const unsubscribe = store.subscribe(() => {});
    await Promise.resolve();
    await Promise.resolve();
    expect(store.getSnapshot().status).toBe("ready");

    const s = makeSession("1", "2026-11-01", "bronce", repsFor(100));
    await store.upsertSession(s);
    await store.saveProfile(profile);
    await store.deleteSession("1");
    await store.upsertSession(s);
    unsubscribe();

    const persisted = await new LocalStorageRepository(storage).load();
    expect(persisted.sessions).toEqual([s]);
    expect(persisted.profile).toEqual(profile);
  });
});

describe("export / import", () => {
  const data: AppData = {
    profile,
    sessions: [
      makeSession("1", "2026-11-01", "plata", repsFor(120)),
      makeSession("2", "2026-11-08", "plata", [10, null, 10, 10, 10, 10]),
    ],
    lastExportedAt: null,
  };

  it("builds a versioned file and re-imports to the same state", () => {
    const now = new Date("2026-12-01T10:00:00.000Z");
    const file = buildExportFile(data, now);
    expect(file).toMatchObject({ app: "ifbb-fitness-tracker", version: 1, exportedAt: now.toISOString() });
    expect(exportFileName(now)).toBe("fitness-challenge-2026-12-01.json");

    const result = parseImport(JSON.stringify(file));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.file.profile).toEqual(data.profile);
    expect(result.file.sessions).toEqual(data.sessions);
    expect(result.summary).toMatchObject({
      sessionCount: 2,
      firstDate: "2026-11-01",
      lastDate: "2026-11-08",
      profileName: "Ana",
    });
  });

  it("rejects invalid JSON", () => {
    const r = parseImport("nope");
    expect(r).toEqual({ ok: false, error: "El archivo no es un JSON válido." });
  });

  it("rejects files from another app or version", () => {
    expect(parseImport(JSON.stringify({ app: "other" })).ok).toBe(false);
    expect(parseImport("[]").ok).toBe(false);
    const wrongVersion = parseImport(JSON.stringify({ ...buildExportFile(data), version: 2 }));
    expect(wrongVersion.ok).toBe(false);
    if (!wrongVersion.ok) expect(wrongVersion.error).toContain("Versión");
  });

  it("rejects malformed sessions with a located message", () => {
    const file = buildExportFile(data);
    const bad = { ...file, sessions: [{ ...file.sessions[0], date: "2026-13-45" }] };
    const r = parseImport(JSON.stringify(bad));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("sessions.0.date");

    const short = { ...file, sessions: [{ ...file.sessions[0], results: file.sessions[0].results.slice(0, 3) }] };
    expect(parseImport(JSON.stringify(short)).ok).toBe(false);
  });

  it("rejects duplicated session ids", () => {
    const file = buildExportFile(data);
    const dup = { ...file, sessions: [file.sessions[0], file.sessions[0]] };
    const r = parseImport(JSON.stringify(dup));
    expect(r).toEqual({ ok: false, error: "El archivo tiene sesiones duplicadas." });
  });

  it("recomputes derived totals", () => {
    const file = buildExportFile(data);
    const tampered = { ...file, sessions: [{ ...file.sessions[0], totalReps: 9999, complete: false }] };
    const r = parseImport(JSON.stringify(tampered));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.file.sessions[0].totalReps).toBe(120);
      expect(r.file.sessions[0].complete).toBe(true);
    }
  });
});
