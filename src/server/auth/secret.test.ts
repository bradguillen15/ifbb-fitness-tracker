import { describe, expect, it } from "vitest";
import { DEV_ONLY_AUTH_SECRET, resolveAuthSecret } from "./secret";

describe("resolveAuthSecret", () => {
  it("uses AUTH_SECRET when set", () => {
    expect(resolveAuthSecret({ AUTH_SECRET: "abc", NODE_ENV: "production" })).toBe("abc");
  });

  it("falls back to the dev secret only in development with a file: database", () => {
    expect(
      resolveAuthSecret({ NODE_ENV: "development", TURSO_DATABASE_URL: "file:./ifbb-local.db" }),
    ).toBe(DEV_ONLY_AUTH_SECRET);
  });

  it("never falls back for Turso, production or an unset database", () => {
    expect(
      resolveAuthSecret({ NODE_ENV: "development", TURSO_DATABASE_URL: "libsql://x.turso.io" }),
    ).toBeUndefined();
    expect(
      resolveAuthSecret({ NODE_ENV: "production", TURSO_DATABASE_URL: "file:./x.db" }),
    ).toBeUndefined();
    expect(resolveAuthSecret({ NODE_ENV: "development" })).toBeUndefined();
    expect(resolveAuthSecret({})).toBeUndefined();
  });
});
