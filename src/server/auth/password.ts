import { compare, hash } from "bcryptjs";

export const DEFAULT_BCRYPT_ROUNDS = 10;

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
