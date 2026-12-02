import { describe, expect, it } from "vitest";
import { createMemoryStorage, LocalStorageRepository } from "./localStorageRepository";
import { AppStore } from "./store";
import { makeSession, repsFor } from "@/test/fixtures";

describe("AppStore write failures", () => {
  it("rolls the optimistic change back and rethrows", async () => {
    const repository = new LocalStorageRepository(createMemoryStorage());
    const failing = Object.assign(Object.create(repository), {
      load: () => repository.load(),
      upsertSession: () => Promise.reject(new Error("offline")),
    });
    const store = new AppStore(failing);
    const unsubscribe = store.subscribe(() => {});
    await store.reload();

    const session = makeSession("s1", "2026-11-01", "bronce", repsFor(60));
    await expect(store.upsertSession(session)).rejects.toThrow("offline");

    const snapshot = store.getSnapshot();
    expect(snapshot.status === "ready" && snapshot.data.sessions).toEqual([]);
    unsubscribe();
  });
});
