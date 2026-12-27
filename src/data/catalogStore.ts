import type { Catalog } from "@/domain/types";
import { catalog as bundledCatalog } from "./catalog";
import { catalogSchema } from "./schema";

type CatalogSnapshot =
  | { status: "loading" }
  | { status: "ready"; catalog: Catalog; source: "api" | "fallback" };

const LOADING: CatalogSnapshot = { status: "loading" };

/**
 * Fetches the catalog from GET /api/catalog each time a screen that uses it opens, showing the
 * previous one meanwhile. If the first request fails (for example offline in the gym) the bundled
 * copy keeps the app usable.
 */
export class CatalogStore {
  private snapshot: CatalogSnapshot = LOADING;
  private readonly listeners = new Set<() => void>();
  private pending: Promise<Catalog | null> | null = null;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    void this.refresh();
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): CatalogSnapshot => this.snapshot;
  getServerSnapshot = (): CatalogSnapshot => LOADING;

  private set(snapshot: CatalogSnapshot) {
    this.snapshot = snapshot;
    this.listeners.forEach((l) => l());
  }

  /** Resolves to the current catalog, or null when it could not be read. */
  refresh(): Promise<Catalog | null> {
    this.pending ??= this.fetchCatalog().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  private async fetchCatalog(): Promise<Catalog | null> {
    try {
      const res = await fetch("/api/catalog");
      if (!res.ok) throw new Error(`catalog ${res.status}`);
      const catalog = catalogSchema.parse(await res.json()) as Catalog;
      this.set({ status: "ready", catalog, source: "api" });
      return catalog;
    } catch {
      if (this.snapshot.status === "loading") {
        this.set({ status: "ready", catalog: bundledCatalog, source: "fallback" });
      }
      return null;
    }
  }
}

let singleton: CatalogStore | null = null;

export function getCatalogStore(): CatalogStore {
  if (!singleton) singleton = new CatalogStore();
  return singleton;
}
