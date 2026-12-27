import { afterEach, describe, expect, it, vi } from "vitest";
import { catalog as bundled } from "./catalog";
import { CatalogStore } from "./catalogStore";

const respond = (body: unknown) => Promise.resolve(Response.json(body));
const renamed = {
  categories: bundled.categories.map((c) => ({
    ...c,
    exercises: c.exercises.map((e, i) => (i === 0 ? { ...e, id: `${e.id}-new`, name: "Nuevo" } : e)),
  })),
};

afterEach(() => vi.unstubAllGlobals());

describe("CatalogStore", () => {
  const firstName = (store: CatalogStore) => {
    const snapshot = store.getSnapshot();
    return snapshot.status === "ready" ? snapshot.catalog.categories[0].exercises[0].name : null;
  };

  it("asks again when a screen reopens, keeping the previous catalog meanwhile", async () => {
    const fetchMock = vi.fn(() => respond(bundled));
    vi.stubGlobal("fetch", fetchMock);
    const store = new CatalogStore();
    store.subscribe(() => {})();
    await store.refresh();
    const before = firstName(store);

    fetchMock.mockImplementation(() => respond(renamed));
    const close = store.subscribe(() => {});
    expect(firstName(store)).toBe(before);
    await store.refresh();
    expect(firstName(store)).toBe("Nuevo");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    close();
  });

  it("falls back to the bundled copy only when it has nothing better", async () => {
    vi.stubGlobal("fetch", vi.fn(() => respond(renamed)));
    const store = new CatalogStore();
    await store.refresh();
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
    expect(await store.refresh()).toBeNull();
    expect(firstName(store)).toBe("Nuevo");

    const offline = new CatalogStore();
    await offline.refresh();
    expect(firstName(offline)).toBe(bundled.categories[0].exercises[0].name);
  });
});
