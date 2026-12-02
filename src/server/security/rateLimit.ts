import { eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { rateLimits } from "@/db/schema";

export interface RateLimitRule {
  /** Hits allowed inside one window. */
  limit: number;
  windowMs: number;
}

/** Port: a fixed-window counter keyed by an arbitrary string. */
export interface RateLimiter {
  /** Counts one hit and reports whether it is still within the rule. */
  consume(key: string, rule: RateLimitRule): Promise<{ allowed: boolean }>;
  /** Read-only: true when the key already used up its hits in the current window. */
  isBlocked(key: string, rule: RateLimitRule): Promise<boolean>;
  reset(key: string): Promise<void>;
}

/** Drizzle adapter. Counters live in the app database so they survive restarts and are shared across instances. */
export class DbRateLimiter implements RateLimiter {
  constructor(
    private readonly db: Db,
    private readonly now: () => number = Date.now,
  ) {}

  async consume(key: string, rule: RateLimitRule): Promise<{ allowed: boolean }> {
    const now = this.now();
    const expired = sql`${rateLimits.windowStart} <= ${now - rule.windowMs}`;
    // One atomic statement: start a new window when the old one expired, else increment.
    const [row] = await this.db
      .insert(rateLimits)
      .values({ key, count: 1, windowStart: now })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`CASE WHEN ${expired} THEN 1 ELSE ${rateLimits.count} + 1 END`,
          windowStart: sql`CASE WHEN ${expired} THEN ${now} ELSE ${rateLimits.windowStart} END`,
        },
      })
      .returning({ count: rateLimits.count });
    return { allowed: row.count <= rule.limit };
  }

  async isBlocked(key: string, rule: RateLimitRule): Promise<boolean> {
    const [row] = await this.db.select().from(rateLimits).where(eq(rateLimits.key, key));
    if (!row || row.windowStart <= this.now() - rule.windowMs) return false;
    return row.count >= rule.limit;
  }

  async reset(key: string): Promise<void> {
    await this.db.delete(rateLimits).where(eq(rateLimits.key, key));
  }
}
