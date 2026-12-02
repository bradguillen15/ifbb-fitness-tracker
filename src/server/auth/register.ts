import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { users } from "@/db/schema";
import { hashPassword } from "./password";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre.").max(60, "El nombre es demasiado largo."),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,20}$/, "Usa de 3 a 20 letras minúsculas, números o guion bajo."),
  email: z.string().trim().toLowerCase().max(120).email("Escribe un correo válido."),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(72, "La contraseña puede tener hasta 72 caracteres."),
  sex: z.enum(["male", "female"], { error: "Elige tu sexo." }),
  mainCategory: z.enum(["bronce", "plata", "oro"], { error: "Elige tu categoría principal." }),
});

export type RegisterField = keyof z.infer<typeof registerSchema>;
export type RegisterFieldErrors = Partial<Record<RegisterField, string>>;

export type RegisterResult =
  | { ok: true; userId: string }
  | { ok: false; fieldErrors: RegisterFieldErrors };

const EMAIL_TAKEN = "Ya existe una cuenta con este correo.";
const USERNAME_TAKEN = "Este usuario ya está en uso.";

function errorText(error: unknown): string {
  const parts: string[] = [];
  for (let e: unknown = error; e instanceof Error; e = e.cause) parts.push(e.message);
  return parts.join(" | ");
}

/** Validates, enforces unique email/username and creates a competitor account. */
export async function registerUser(db: Db, input: unknown, bcryptRounds: number): Promise<RegisterResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: RegisterFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as RegisterField | undefined;
      if (field && !fieldErrors[field]) fieldErrors[field] = issue.message;
    }
    return { ok: false, fieldErrors };
  }

  const data = parsed.data;
  const taken: RegisterFieldErrors = {};
  const [byEmail] = await db.select({ id: users.id }).from(users).where(eq(users.email, data.email));
  if (byEmail) taken.email = EMAIL_TAKEN;
  const [byUsername] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, data.username));
  if (byUsername) taken.username = USERNAME_TAKEN;
  if (taken.email || taken.username) return { ok: false, fieldErrors: taken };

  const userId = randomUUID();
  try {
    await db.insert(users).values({
      id: userId,
      name: data.name,
      username: data.username,
      email: data.email,
      passwordHash: await hashPassword(data.password, bcryptRounds),
      role: "competitor",
      sex: data.sex,
      mainCategory: data.mainCategory,
    });
  } catch (error) {
    // Two registrations racing past the checks above still hit the unique indexes.
    const text = errorText(error);
    if (/users\.email/.test(text)) return { ok: false, fieldErrors: { email: EMAIL_TAKEN } };
    if (/users\.username/.test(text)) return { ok: false, fieldErrors: { username: USERNAME_TAKEN } };
    throw error;
  }
  return { ok: true, userId };
}
