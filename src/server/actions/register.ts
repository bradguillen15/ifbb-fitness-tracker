"use server";

import { headers } from "next/headers";
import { getDb } from "@/db/client";
import { resolveBcryptRounds } from "@/server/auth/password";
import { registerUserLimited, type RegisterResult } from "@/server/auth/register";
import { clientIpFrom } from "@/server/security/clientIp";
import { DbRateLimiter } from "@/server/security/rateLimit";

export async function registerAction(input: unknown): Promise<RegisterResult> {
  const db = getDb();
  const ip = clientIpFrom(await headers());
  return registerUserLimited(db, new DbRateLimiter(db), ip, input, resolveBcryptRounds(process.env));
}
