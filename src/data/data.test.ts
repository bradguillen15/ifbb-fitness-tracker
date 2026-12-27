import { describe, expect, it } from "vitest";
import { makeSession, repsFor } from "@/test/fixtures";
import type { Profile } from "@/domain/types";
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
    expect(await repo.load()).toEqual({ profile: null, sessions: [] });
  });

  it("round-trips profile and sessions", async () => {
    const storage = createMemoryStorage();
    const repo = new LocalStorageRepository(storage);
    const s1 = makeSession("1", "2026-11-01", "plata", repsFor(120));
    const s2 = makeSession("2", "2026-11-08", "plata", repsFor(130));
    await repo.saveProfile(profile);
    await repo.saveWeight(profile.bodyWeights[0]);
    await repo.upsertSession(s1);
    await repo.upsertSession(s2);

    const again = await new LocalStorageRepository(storage).load();
    expect(again.profile).toEqual(profile);
    // New sessions borrow the body weight on record, like the database repository.
    expect(again.sessions).toEqual([s1, s2].map((s) => ({ ...s, bodyWeightKg: 61.5 })));
  });

  it("keeps the optional height in the guest profile", async () => {
    const repo = new LocalStorageRepository(createMemoryStorage());
    await repo.saveProfile({ ...profile, heightCm: 171.5 });
    expect((await repo.load()).profile?.heightCm).toBe(171.5);
  });

  it("recomputes totals instead of trusting the client", async () => {
    const repo = new LocalStorageRepository(createMemoryStorage());
    const s = makeSession("1", "2026-11-01", "oro", repsFor(60));
    await repo.upsertSession({ ...s, totalReps: 999, complete: false });
    const [stored] = (await repo.load()).sessions;
    expect(stored).toMatchObject({ totalReps: s.totalReps, complete: s.complete });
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

  it("refuses a name it could not read back, and keeps the sessions", async () => {
    const storage = createMemoryStorage();
    const repo = new LocalStorageRepository(storage);
    await repo.saveProfile(profile);
    await repo.upsertSession(makeSession("1", "2026-11-01", "plata", repsFor(120)));
    await expect(repo.saveProfile({ ...profile, name: "x".repeat(61) })).rejects.toThrow();
    const again = await new LocalStorageRepository(storage).load();
    expect(again.profile?.name).toBe("Ana");
    expect(again.sessions).toHaveLength(1);
  });

  it("recovers data stored with a name that is too long", async () => {
    const storage = createMemoryStorage();
    const session = makeSession("1", "2026-11-01", "plata", repsFor(120));
    storage.setItem(STORAGE_KEY, JSON.stringify({ profile: { ...profile, name: "x".repeat(80) }, sessions: [session] }));
    const data = await new LocalStorageRepository(storage).load();
    expect(data.profile?.name).toBe("x".repeat(60));
    expect(data.sessions).toEqual([session]);
  });

  it("changes one weight at a time and never through the profile", async () => {
    const storage = createMemoryStorage();
    const repo = new LocalStorageRepository(storage);
    await repo.saveProfile(profile);
    await repo.saveWeight({ date: "2026-11-01", kg: 61 });
    // Another tab with an older copy.
    await new LocalStorageRepository(storage).saveWeight({ date: "2026-11-02", kg: 62 });
    await repo.saveProfile({ ...profile, heightCm: 170, bodyWeights: [] } as Profile);
    await repo.saveWeight({ date: "2026-11-03", kg: 60 }, "2026-11-01");
    expect((await repo.load()).profile?.bodyWeights).toEqual([
      { date: "2026-11-02", kg: 62 },
      { date: "2026-11-03", kg: 60 },
    ]);
    await repo.deleteWeight("2026-11-02");
    expect((await repo.load()).profile?.bodyWeights).toEqual([{ date: "2026-11-03", kg: 60 }]);
  });

  it("restores a deleted session without borrowing a body weight", async () => {
    const repo = new LocalStorageRepository(createMemoryStorage());
    const session = makeSession("1", "2026-11-01", "plata", repsFor(120));
    await repo.upsertSession(session);
    await repo.saveProfile(profile);
    await repo.saveWeight(profile.bodyWeights[0]);
    await repo.deleteSession("1");
    await repo.restoreSession(session);
    expect((await repo.load()).sessions).toEqual([session]);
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
    await store.saveWeight(profile.bodyWeights[0]);
    await store.deleteSession("1");
    await store.upsertSession(s);
    unsubscribe();

    const persisted = await new LocalStorageRepository(storage).load();
    expect(persisted.sessions).toEqual([{ ...s, bodyWeightKg: 61.5 }]);
    expect(persisted.profile).toEqual(profile);
  });
});
