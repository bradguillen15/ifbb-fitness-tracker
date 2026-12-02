import type { Catalog } from "@/domain/types";
import { catalog as bundledCatalog } from "./catalog";
import { catalogSchema } from "./schema";

export type CatalogSnapshot =
  | { status: "loading" }
  | { status: "ready"; catalog: Catalog; source: "api" | "fallback" };

const LOADING: CatalogSnapshot = { status: "loading" };

/**
 * Fetches the catalog from GET /api/catalog once. If the request fails
 * (for example offline in the gym) the bundled copy keeps the app usable.
 */
export class CatalogStore {
  private snapshot: CatalogSnapshot = LOADING;
  private readonly listeners = new Set<() => void>();
  private started = false;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    this.start();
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

  private start() {
    if (this.started) return;
    this.started = true;
    void fetch("/api/catalog")
      .then((res) => {
        if (!res.ok) throw new Error(`catalog ${res.status}`);
        return res.json();
      })
      .then((json) => {
        const parsed = catalogSchema.parse(json) as Catalog;
        this.set({ status: "ready", catalog: parsed, source: "api" });
      })
      .catch(() => {
        this.set({ status: "ready", catalog: bundledCatalog, source: "fallback" });
      });
  }
}

let singleton: CatalogStore | null = null;

export function getCatalogStore(): CatalogStore {
  if (!singleton) singleton = new CatalogStore();
  return singleton;
}
