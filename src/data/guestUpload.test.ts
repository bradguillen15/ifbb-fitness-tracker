import { describe, expect, it } from "vitest";
import { clearGuestData, markUploaded, pendingGuestSessions, readUploadedIds } from "./guestUpload";
import { createMemoryStorage, LocalStorageRepository } from "./localStorageRepository";
import { makeSession, repsFor } from "@/test/fixtures";

describe("guest upload bookkeeping", () => {
  const a = makeSession("a", "2026-11-01", "bronce", repsFor(60));
  const b = makeSession("b", "2026-11-02", "bronce", repsFor(66));

  it("offers only sessions not uploaded to this account", () => {
    const storage = createMemoryStorage();
    expect(pendingGuestSessions([a, b], readUploadedIds(storage, "u1")).map((s) => s.id)).toEqual(["a", "b"]);

    markUploaded(storage, "u1", ["a"]);
    markUploaded(storage, "u1", ["a"]);
    expect(pendingGuestSessions([a, b], readUploadedIds(storage, "u1")).map((s) => s.id)).toEqual(["b"]);
    // Another account still gets the full offer.
    expect(pendingGuestSessions([a, b], readUploadedIds(storage, "u2"))).toHaveLength(2);
  });

  it("clears the guest data and the bookkeeping", async () => {
    const storage = createMemoryStorage();
    const repository = new LocalStorageRepository(storage);
    await repository.upsertSession(a);
    markUploaded(storage, "u1", ["a"]);

    clearGuestData(storage);

    expect((await repository.load()).sessions).toEqual([]);
    expect(readUploadedIds(storage, "u1").size).toBe(0);
  });

  it("survives a corrupted bookkeeping value", () => {
    const storage = createMemoryStorage();
    storage.setItem("ifbb-fitness-tracker:uploaded:v1", "{nope");
    expect(readUploadedIds(storage, "u1").size).toBe(0);
  });
});
