import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { catalog } from "@/data/catalog";
import { catalogSchema } from "@/data/schema";
import { exercises } from "@/db/schema";
import { seedDatabase } from "@/db/seed/seed";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { loadCatalog } from "./catalog";

describe("loadCatalog", () => {
  let temp: TempDb;

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: 4 });
  });
  afterAll(() => temp.cleanup());

  it("returns the seeded catalog identical to the static source", async () => {
    const loaded = await loadCatalog(temp.db);
    expect(loaded).toEqual(catalog);
    expect(catalogSchema.safeParse(loaded).success).toBe(true);
  });

  it("omits inactive exercises", async () => {
    await temp.db.update(exercises).set({ active: false }).where(eq(exercises.id, "oro-6"));
    const loaded = await loadCatalog(temp.db);
    expect(loaded.categories.find((c) => c.id === "oro")?.exercises).toHaveLength(5);
    await temp.db.update(exercises).set({ active: true }).where(eq(exercises.id, "oro-6"));
  });
});
