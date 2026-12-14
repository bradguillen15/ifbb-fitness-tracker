import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { users } from "@/db/schema";
import { DEFAULT_COUNTRY_CODE } from "@/domain/country";
import type { RateLimiter } from "@/server/security/rateLimit";
import { REGISTER_IP_RULE } from "@/server/security/rules";
import { hashPassword, passwordSchema } from "./password";

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().max(120).email("email_invalid"),
  password: passwordSchema.min(8, "password_short"),
});

export type RegisterField = keyof z.infer<typeof registerSchema>;
/** Codes, not copy: the client translates them (see `auth.errors` in the i18n dictionaries). */
export type RegisterErrorCode = "email_invalid" | "password_short" | "password_too_long" | "email_taken";
export type RegisterFormErrorCode = "too_many_attempts";
export type RegisterFieldErrors = Partial<Record<RegisterField, RegisterErrorCode>>;

export type RegisterResult =
  | { ok: true; userId: string }
  | { ok: false; fieldErrors: RegisterFieldErrors }
  | { ok: false; fieldErrors: RegisterFieldErrors; formError: RegisterFormErrorCode };

export const TOO_MANY_ATTEMPTS: RegisterFormErrorCode = "too_many_attempts";

const EMAIL_TAKEN: RegisterErrorCode = "email_taken";

/** Display name derived from the email local part, e.g. "ana.perez@x.com" -> "ana.perez". */
export function nameFromEmail(email: string): string {
  const local = email.split("@")[0]?.trim() ?? "";
  return (local || email).slice(0, 60);
}

/** Validates, enforces a unique email and creates a competitor account without a profile. */
export async function registerUser(db: Db, input: unknown, bcryptRounds: number): Promise<RegisterResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: RegisterFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as RegisterField | undefined;
      if (field && !fieldErrors[field]) fieldErrors[field] = issue.message as RegisterErrorCode;
    }
    return { ok: false, fieldErrors };
  }

  const data = parsed.data;
  const emailExists = async () => {
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.email, data.email));
    return Boolean(row);
  };
  if (await emailExists()) return { ok: false, fieldErrors: { email: EMAIL_TAKEN } };

  const userId = randomUUID();
  try {
    await db.insert(users).values({
      id: userId,
      name: nameFromEmail(data.email),
      email: data.email,
      passwordHash: await hashPassword(data.password, bcryptRounds),
      role: "competitor",
      countryCode: DEFAULT_COUNTRY_CODE,
    });
  } catch (error) {
    // Two registrations racing past the check above hit the unique index: re-check
    // instead of matching driver error text.
    if (await emailExists()) return { ok: false, fieldErrors: { email: EMAIL_TAKEN } };
    throw error;
  }
  return { ok: true, userId };
}

/**
 * `registerUser` behind a per-IP limiter. The duplicate-email message reveals that
 * an account exists, so every well-formed attempt is counted before the lookup.
 */
export async function registerUserLimited(
  db: Db,
  limiter: RateLimiter,
  ip: string,
  input: unknown,
  bcryptRounds: number,
): Promise<RegisterResult> {
  // Malformed input never reaches the database, so it is not counted.
  if (registerSchema.safeParse(input).success) {
    const { allowed } = await limiter.consume(`register:ip:${ip}`, REGISTER_IP_RULE);
    if (!allowed) return { ok: false, fieldErrors: {}, formError: TOO_MANY_ATTEMPTS };
  }
  return registerUser(db, input, bcryptRounds);
}
