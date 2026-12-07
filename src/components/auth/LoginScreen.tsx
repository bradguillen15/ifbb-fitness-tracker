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
import { useI18n } from "@/hooks/useLocale";

export function LoginScreen({ googleEnabled }: { googleEnabled?: boolean }) {
  const router = useRouter();
  const auth = useAuth();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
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
    if (!email.trim() || !password) {
      setError(t.auth.enterEmailPassword);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });
      if (!result || result.error) {
        setError(t.auth.badCredentials);
        return;
      }
      toast.success(t.auth.signedIn);
      router.push("/");
    } catch {
      setError(t.auth.signInFailed);
    } finally {
      setPending(false);
    }
  };

  return (
    <NarrowPage>
      <PageHeader title={t.auth.loginTitle} />
      <form onSubmit={submit} className={`flex flex-1 flex-col gap-4 ${FORM_CARD_CLASS} ${ready ? "" : "invisible"}`}
        aria-hidden={!ready}
        noValidate
      >
        <TextField
          id="correo-i"
          label={t.auth.email}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          id="clave-i"
          label={t.auth.password}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p role="alert" className="m-0 text-[13px] text-negative">
            {error}
          </p>
        )}
        <div className="flex-1" />
        <button
          type="submit"
          disabled={pending}
          className="pressable flex h-14 items-center justify-center rounded-2xl hover-accent bg-accent text-[16px] font-bold text-bg disabled:opacity-50"
        >
          {pending ? t.auth.signingIn : t.auth.loginTitle}
        </button>
        {googleEnabled && <GoogleButton />}
        <p className="m-0 text-center text-[13px] text-muted">
          {t.auth.noAccount}{" "}
          <Link href="/registro" className="link-accent inline-flex min-h-11 items-center font-semibold">
            {t.auth.createAccount}
          </Link>
        </p>
      </form>
    </NarrowPage>
  );
}
