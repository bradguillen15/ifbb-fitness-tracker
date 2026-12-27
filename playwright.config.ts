import { defineConfig, devices } from "@playwright/test";
import { E2E_BCRYPT_ROUNDS, E2E_DB_URL } from "./e2e/db";

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  // One shared throwaway database, so tests run one at a time.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    // The app defaults to Spanish for Spanish browsers; the suite asserts Spanish copy.
    locale: "es-ES",
    ...devices["Desktop Chrome"],
  },
  // Both projects share one throwaway database and run one after the other.
  projects: [
    {
      name: "mobile",
      testMatch: "mobile.spec.ts",
      use: { viewport: { width: 390, height: 844 } },
    },
    {
      name: "desktop",
      testMatch: ["desktop.spec.ts", "pwa.spec.ts", "theme.spec.ts", "language.spec.ts", "sessions.spec.ts", "teams.spec.ts", "regressions.spec.ts"],
      use: { viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: `pnpm exec next build && pnpm exec next start -p ${PORT}`,
    url: `${BASE_URL}/registro`,
    // Never attach to an already running server: it could be bound to a real database.
    reuseExistingServer: false,
    timeout: 300_000,
    env: {
      TURSO_DATABASE_URL: E2E_DB_URL,
      TURSO_AUTH_TOKEN: "",
      AUTH_SECRET: "e2e-only-secret-for-the-throwaway-database",
      BCRYPT_ROUNDS: String(E2E_BCRYPT_ROUNDS),
    },
  },
});
