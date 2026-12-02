"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";

/** Presentational "Continuar con Google" button; the redirect to Google leaves the page. */
export function GoogleButton() {
  const [pending, setPending] = useState(false);

  const start = async () => {
    if (pending) return;
    setPending(true);
    try {
      await signIn("google", { callbackUrl: "/" });
    } catch {
      setPending(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-3 text-[12px] text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        o
        <span className="h-px flex-1 bg-border" />
      </div>
      <button
        type="button"
        onClick={start}
        disabled={pending}
        className="pressable hover-border flex h-14 items-center justify-center rounded-2xl border border-border bg-bg text-[16px] font-semibold text-text disabled:opacity-50"
      >
        {pending ? "Redirigiendo…" : "Continuar con Google"}
      </button>
    </>
  );
}
