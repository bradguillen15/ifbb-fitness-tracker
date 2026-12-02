import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { DbRateLimiter } from "./rateLimit";
import { clientIpFrom } from "./clientIp";

const rule = { limit: 2, windowMs: 1000 };

describe("DbRateLimiter", () => {
  let temp: TempDb;
  let now = 1_000_000;
  let limiter: DbRateLimiter;

  beforeAll(async () => {
    temp = await createTempDb();
    limiter = new DbRateLimiter(temp.db, () => now);
  });
  afterAll(() => temp.cleanup());

  it("allows up to the limit, then rejects inside the window", async () => {
    expect((await limiter.consume("a", rule)).allowed).toBe(true);
    expect((await limiter.consume("a", rule)).allowed).toBe(true);
    expect((await limiter.consume("a", rule)).allowed).toBe(false);
    expect(await limiter.isBlocked("a", rule)).toBe(true);
  });

  it("keeps keys independent", async () => {
    expect(await limiter.isBlocked("b", rule)).toBe(false);
    expect((await limiter.consume("b", rule)).allowed).toBe(true);
  });

  it("starts a new window after it expires", async () => {
    now += 1001;
    expect(await limiter.isBlocked("a", rule)).toBe(false);
    expect((await limiter.consume("a", rule)).allowed).toBe(true);
  });

  it("counts concurrent hits atomically", async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => limiter.consume("c", rule)));
    expect(results.filter((r) => r.allowed)).toHaveLength(2);
  });

  it("reset clears the counter", async () => {
    await limiter.consume("d", rule);
    await limiter.consume("d", rule);
    expect(await limiter.isBlocked("d", rule)).toBe(true);
    await limiter.reset("d");
    expect(await limiter.isBlocked("d", rule)).toBe(false);
  });
});

describe("clientIpFrom", () => {
  it("prefers the first x-forwarded-for entry, then x-real-ip, then unknown", () => {
    expect(clientIpFrom(new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2", "x-real-ip": "3.3.3.3" }))).toBe("1.1.1.1");
    expect(clientIpFrom(new Headers({ "x-real-ip": "3.3.3.3" }))).toBe("3.3.3.3");
    expect(clientIpFrom(new Headers())).toBe("unknown");
  });
});
