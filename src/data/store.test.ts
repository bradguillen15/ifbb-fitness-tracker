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

  it("does not publish a profile that could not be saved", async () => {
    const repository = new LocalStorageRepository(createMemoryStorage());
    const store = new AppStore(repository);
    const unsubscribe = store.subscribe(() => {});
    await store.saveProfile({ name: "Ana", sex: "female", mainCategory: "plata" });
    const names: (string | undefined)[] = [];
    const stop = store.subscribe(() => {
      const snapshot = store.getSnapshot();
      if (snapshot.status === "ready") names.push(snapshot.data.profile?.name);
    });
    await expect(store.saveProfile({ name: "x".repeat(61), sex: "female", mainCategory: "plata" })).rejects.toThrow();
    expect(names.every((name) => name === "Ana")).toBe(true);
    stop();
    unsubscribe();
  });
});
