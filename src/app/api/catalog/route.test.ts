import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { catalogSchema } from "@/data/schema";
import { exercises } from "@/db/schema";
import { seedDatabase } from "@/db/seed/seed";
import { createTempDb, type TempDb } from "@/test/tempDb";

let current: TempDb | null = null;
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/db/client", () => ({
  getDb: () => {
    if (!current) throw new Error("database unavailable");
    return current.db;
  },
}));

const { GET } = await import("./route");

describe("GET /api/catalog", () => {
  let temp: TempDb;

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: 4 });
  });
  afterAll(() => temp.cleanup());
  beforeEach(() => {
    current = temp;
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("returns the catalog in the shape the client validates", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = await response.json();
    expect(catalogSchema.safeParse(body).success).toBe(true);
    expect(body.categories.map((c: { id: string }) => c.id)).toEqual(["bronce", "plata", "oro"]);
    expect(body.categories.every((c: { exercises: unknown[] }) => c.exercises.length === 6)).toBe(true);
  });

  it("lists only active exercises", async () => {
    await temp.db.update(exercises).set({ active: false }).where(eq(exercises.id, "oro-6"));
    try {
      const body = await (await GET()).json();
      const ids = body.categories.flatMap((c: { exercises: { id: string }[] }) => c.exercises.map((e) => e.id));
      expect(ids).not.toContain("oro-6");
      expect(ids).toHaveLength(17);
    } finally {
      await temp.db.update(exercises).set({ active: true }).where(eq(exercises.id, "oro-6"));
    }
  });

  it("sets no shared cache headers: the answer is rendered per request", async () => {
    const response = await GET();
    expect(response.headers.get("cache-control")).toBeNull();
  });

  it("answers 503 when the database cannot be read, without leaking the error", async () => {
    current = null;
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Catalog unavailable" });
  });

  it("answers 503 when the catalog is empty", async () => {
    const empty = await createTempDb();
    current = empty;
    try {
      const response = await GET();
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: "Catalog is empty" });
    } finally {
      empty.cleanup();
    }
  });
});
