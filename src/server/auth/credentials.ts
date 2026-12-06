import { z } from "zod";
import type { Db } from "@/db/client";
import { findUserByEmail } from "@/server/data/users";
import type { RateLimiter } from "@/server/security/rateLimit";
import { SIGN_IN_EMAIL_RULE, SIGN_IN_IP_RULE } from "@/server/security/rules";
import { hashPassword, passwordSchema, resolveBcryptRounds, verifyPassword } from "./password";

const credentialsSchema = z.object({
  email: z.string().min(1).max(120),
  password: passwordSchema.min(1),
});

let dummyHash: Promise<string> | undefined;

/**
 * Hash of a throwaway string at the configured cost, computed once. Only used to
 * equalize response time, so its cost must match real hashes (`BCRYPT_ROUNDS`).
 */
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword("dummy-password-for-timing", resolveBcryptRounds(process.env));
  return dummyHash;
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: "competitor" | "admin";
  authVersion: number;
}

/**
 * Credentials sign-in with throttling. Returns null for every failure (unknown
 * email, Google-only account, wrong password, rate limited) so callers cannot
 * tell them apart.
 */
export async function authenticateCredentials(
  db: Db,
  limiter: RateLimiter,
  raw: unknown,
  ip: string,
): Promise<AuthenticatedUser | null> {
  const parsed = credentialsSchema.safeParse(raw);
  if (!parsed.success) return null;

  const email = parsed.data.email.trim().toLowerCase();
  const emailKey = `signin:email:${email}`;
  const ipKey = `signin:ip:${ip}`;

  // Count the attempt BEFORE the slow bcrypt compare: consume is atomic, so parallel
  // requests cannot all slip past a check-then-act gap. Successful sign-ins also count
  // against the IP key (the email key is reset on success); the IP limit is generous.
  const [emailHit, ipHit] = await Promise.all([
    limiter.consume(emailKey, SIGN_IN_EMAIL_RULE),
    limiter.consume(ipKey, SIGN_IN_IP_RULE),
  ]);
  if (!emailHit.allowed || !ipHit.allowed) return null;

  const user = await findUserByEmail(db, email);
  // Always run one bcrypt compare, so timing does not reveal whether the account
  // exists or has a password (Google-only accounts have no hash).
  const passwordOk = await verifyPassword(parsed.data.password, user?.passwordHash ?? (await getDummyHash()));

  if (!user?.passwordHash || !passwordOk) return null;

  await limiter.reset(emailKey);
  return { id: user.id, name: user.name, email: user.email, role: user.role, authVersion: user.authVersion };
}
