import { connection } from "next/server";
import { getDb } from "@/db/client";
import { loadCatalog } from "@/server/data/catalog";

/** Exercise catalog from the database. Rendered per request so `next build` never needs a database. */
export async function GET() {
  await connection();
  try {
    const catalog = await loadCatalog(getDb());
    if (catalog.categories.length === 0) {
      return Response.json({ error: "Catalog is empty" }, { status: 503 });
    }
    return Response.json(catalog);
  } catch (error) {
    console.error("Could not load the catalog", error);
    // The client falls back to its bundled copy on any non-OK response.
    return Response.json({ error: "Catalog unavailable" }, { status: 503 });
  }
}
