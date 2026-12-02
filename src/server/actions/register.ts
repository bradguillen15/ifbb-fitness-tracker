"use server";

import { getDb } from "@/db/client";
import { resolveBcryptRounds } from "@/server/auth/password";
import { registerUser, type RegisterResult } from "@/server/auth/register";

export async function registerAction(input: unknown): Promise<RegisterResult> {
  return registerUser(getDb(), input, resolveBcryptRounds(process.env));
}
