import { compare, hash } from "bcryptjs";
import { z } from "zod";

export const DEFAULT_BCRYPT_ROUNDS = 10;

/** Bcrypt ignores everything past 72 bytes, so longer passwords would be silently truncated. */
export const MAX_PASSWORD_BYTES = 72;

/** Shared password rule: at most 72 UTF-8 bytes (not characters). Callers add their own minimum. */
export const passwordSchema = z
  .string()
  .refine((value) => new TextEncoder().encode(value).length <= MAX_PASSWORD_BYTES, {
    message: "La contraseña puede tener hasta 72 bytes.",
  });

/** Bcrypt cost from `BCRYPT_ROUNDS` (kept low in e2e to stay fast), 4 to 15. */
export function resolveBcryptRounds(env: Record<string, string | undefined>): number {
  const parsed = Number(env.BCRYPT_ROUNDS);
  if (Number.isInteger(parsed) && parsed >= 4 && parsed <= 15) return parsed;
  return DEFAULT_BCRYPT_ROUNDS;
}

export function hashPassword(plain: string, rounds: number): Promise<string> {
  return hash(plain, rounds);
}

export function verifyPassword(plain: string, passwordHash: string): Promise<boolean> {
  return compare(plain, passwordHash);
}
