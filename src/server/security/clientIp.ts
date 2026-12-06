/**
 * Best-effort client IP for rate limiting. Prefers `x-vercel-forwarded-for`, which
 * Vercel sets itself and clients cannot spoof there, then `x-real-ip`, then the
 * first `x-forwarded-for` entry. The last two are plain request headers: off
 * Vercel a client could forge them, so the per-email limits are the real backstop.
 */
export function clientIpFrom(headers: Pick<Headers, "get">): string {
  const vercel = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return vercel || headers.get("x-real-ip")?.trim() || forwarded || "unknown";
}
