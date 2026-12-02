import { describe, expect, it } from "vitest";
import { isLocalFileUrl, LOCAL_DATABASE_URL, resolveDatabaseConfig } from "./config";

describe("resolveDatabaseConfig", () => {
  it("uses a file: URL as given", () => {
    expect(resolveDatabaseConfig({ TURSO_DATABASE_URL: "file:./temp.db" })).toEqual({
      url: "file:./temp.db",
      authToken: undefined,
    });
  });

  it("passes the auth token with a libsql URL", () => {
    expect(
      resolveDatabaseConfig({
        TURSO_DATABASE_URL: "libsql://demo.turso.io",
        TURSO_AUTH_TOKEN: "token",
        NODE_ENV: "production",
      }),
    ).toEqual({ url: "libsql://demo.turso.io", authToken: "token" });
  });

  it("falls back to the local file in development", () => {
    expect(resolveDatabaseConfig({ NODE_ENV: "development" }).url).toBe(LOCAL_DATABASE_URL);
  });

  it("throws when unset in production or test", () => {
    expect(() => resolveDatabaseConfig({ NODE_ENV: "production" })).toThrow(/TURSO_DATABASE_URL/);
    expect(() => resolveDatabaseConfig({})).toThrow(/TURSO_DATABASE_URL/);
  });

  it("treats a blank URL as unset", () => {
    expect(() => resolveDatabaseConfig({ TURSO_DATABASE_URL: "  ", NODE_ENV: "production" })).toThrow();
  });
});

describe("isLocalFileUrl", () => {
  it("only accepts file: URLs", () => {
    expect(isLocalFileUrl("file:./x.db")).toBe(true);
    expect(isLocalFileUrl("libsql://x.turso.io")).toBe(false);
  });
});
