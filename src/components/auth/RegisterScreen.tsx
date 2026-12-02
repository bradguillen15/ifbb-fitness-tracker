"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shell/PageHeader";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { SexPicker } from "@/components/ui/SexPicker";
import { FORM_CARD_CLASS, NarrowPage } from "@/components/ui/NarrowPage";
import { TextField } from "@/components/ui/TextField";
import type { CategoryId, Sex } from "@/domain/types";
import { useAuth } from "@/hooks/useAuth";
import { registerAction } from "@/server/actions/register";
import type { RegisterFieldErrors } from "@/server/auth/register";

export function RegisterScreen() {
  const router = useRouter();
  const auth = useAuth();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sex, setSex] = useState<Sex | null>(null);
  const [mainCategory, setMainCategory] = useState<CategoryId>("bronce");
  const [errors, setErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (auth.status === "user") router.replace("/");
  }, [auth.status, router]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setErrors({});
    setFormError(null);
    try {
      const result = await registerAction({ name, username, email, password, sex, mainCategory });
      if (!result.ok) {
        setErrors(result.fieldErrors);
        return;
      }
      const signedIn = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });
      if (!signedIn || signedIn.error) {
        toast.success("Cuenta creada. Ahora inicia sesión.");
        router.push("/ingresar");
        return;
      }
      toast.success("Cuenta creada");
      router.push("/");
    } catch {
      setFormError("No pudimos crear la cuenta. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setPending(false);
    }
  };

  return (
    <NarrowPage>
      <PageHeader title="Crear cuenta" />
      <form onSubmit={submit} className={`flex flex-1 flex-col gap-4 ${FORM_CARD_CLASS}`} noValidate>
        <TextField
          id="nombre-r"
          label="Nombre"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <TextField
          id="usuario-r"
          label="Usuario"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          error={errors.username}
          hint="Letras minúsculas, números o guion bajo."
        />
        <TextField
          id="correo-r"
          label="Correo"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <TextField
          id="clave-r"
          label="Contraseña"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          hint="Mínimo 8 caracteres."
        />
        <SexPicker value={sex} onChange={setSex} error={errors.sex} />
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] text-muted">Categoría principal</span>
          <CategoryPills
            size="lg"
            value={mainCategory}
            onChange={(v) => v !== "all" && setMainCategory(v)}
          />
          {errors.mainCategory && (
            <span role="alert" className="text-[12px] text-negative">
              {errors.mainCategory}
            </span>
          )}
        </div>
        {formError && (
          <p role="alert" className="m-0 text-[13px] text-negative">
            {formError}
          </p>
        )}
        <div className="flex-1" />
        <button
          type="submit"
          disabled={pending}
          className="pressable flex h-14 items-center justify-center rounded-2xl hover-accent bg-accent text-[16px] font-bold text-bg disabled:opacity-50"
        >
          {pending ? "Creando cuenta…" : "Crear cuenta"}
        </button>
        <p className="m-0 text-center text-[13px] text-muted">
          ¿Ya tienes cuenta?{" "}
          <Link href="/ingresar" className="link-accent inline-flex min-h-11 items-center font-semibold">
            Ingresar
          </Link>
        </p>
      </form>
    </NarrowPage>
  );
}
