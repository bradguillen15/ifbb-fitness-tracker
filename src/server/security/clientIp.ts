/**
 * Best-effort client IP for rate limiting. `x-forwarded-for` and `x-real-ip` are
 * plain request headers: they are only trustworthy behind a proxy/platform that
 * overwrites them (e.g. Vercel). Exposed directly to the internet a client could
 * spoof them, so the per-email limits are the real backstop.
 */
export function clientIpFrom(headers: Pick<Headers, "get">): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
