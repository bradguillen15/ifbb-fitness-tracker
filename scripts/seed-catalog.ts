import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { resolveDatabaseConfig } from "../src/db/config";
import * as schema from "../src/db/schema";
import { seedCatalog } from "../src/db/seed/seed";

/** Loads only the exercise catalog into the database selected by the environment. */
async function main() {
  const config = resolveDatabaseConfig({ ...process.env, NODE_ENV: process.env.NODE_ENV ?? "development" });
  const client = createClient({ url: config.url, authToken: config.authToken });
  try {
    await seedCatalog(drizzle(client, { schema }));
    console.log(`Catalog ready in ${config.url.startsWith("file:") ? config.url : "the configured remote database"}.`);
  } finally {
    client.close();
  }
}

main().catch((error: unknown) => {
  console.error("Could not seed the catalog:", error instanceof Error ? error.message : error);
  process.exit(1);
});
