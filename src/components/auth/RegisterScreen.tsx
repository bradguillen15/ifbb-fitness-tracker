"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { PageHeader } from "@/components/shell/PageHeader";
import { FORM_CARD_CLASS, NarrowPage } from "@/components/ui/NarrowPage";
import { TextField } from "@/components/ui/TextField";
import { useAuth } from "@/hooks/useAuth";
import { registerAction } from "@/server/actions/register";
import type { RegisterFieldErrors } from "@/server/auth/register";

export function RegisterScreen({ googleEnabled }: { googleEnabled?: boolean }) {
  const router = useRouter();
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Until the page knows whether Google is on and who is signed in, keep the form's space
  // but hide it, so the first visible paint is already the final layout.
  const ready = googleEnabled !== undefined && auth.status === "guest";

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
      const result = await registerAction({ email, password });
      if (!result.ok) {
        setErrors(result.fieldErrors);
        if ("formError" in result) setFormError(result.formError);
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
      <form onSubmit={submit} className={`flex flex-1 flex-col gap-4 ${FORM_CARD_CLASS} ${ready ? "" : "invisible"}`}
        aria-hidden={!ready}
        noValidate
      >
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
        {googleEnabled && <GoogleButton />}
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
