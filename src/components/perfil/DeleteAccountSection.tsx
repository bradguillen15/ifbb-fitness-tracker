"use client";

import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useAuth } from "@/hooks/useAuth";
import { deleteAccountAction } from "@/server/actions/data";

/** Account deletion for signed-in users. Data kept in this browser as a guest is not touched. */
export function DeleteAccountSection() {
  const auth = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  if (auth.status !== "user") return null;

  const confirm = async () => {
    if (pending) return;
    setPending(true);
    try {
      await deleteAccountAction();
    } catch {
      setPending(false);
      setOpen(false);
      toast.error("No se pudo eliminar la cuenta. Intenta de nuevo.");
      return;
    }
    await signOut({ redirect: false });
    setOpen(false);
    router.push("/");
    toast("Cuenta eliminada");
  };

  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-border p-4">
      <p className="font-display m-0 text-[16px] font-bold">Eliminar cuenta</p>
      <p className="m-0 text-[13px] text-muted">
        Borra tu cuenta, tus sesiones y tus pesos de forma permanente. No se puede deshacer.
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pressable hover-border flex h-12 items-center justify-center rounded-xl border border-border font-semibold text-negative"
      >
        Eliminar cuenta
      </button>
      <ConfirmDialog
        open={open}
        title="¿Eliminar tu cuenta?"
        message="Se borrarán tu cuenta, tus sesiones y tus pesos de forma permanente. No se puede deshacer."
        confirmLabel={pending ? "Eliminando…" : "Sí, eliminar"}
        onConfirm={() => void confirm()}
        onCancel={() => !pending && setOpen(false)}
      />
    </section>
  );
}
