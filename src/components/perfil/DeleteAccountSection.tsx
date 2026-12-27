"use client";

import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useLocale";
import { deleteAccountAction } from "@/server/actions/data";

/** Account deletion for signed-in users. Data kept in this browser as a guest is not touched. */
export function DeleteAccountSection() {
  const auth = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  if (auth.status !== "user") return null;

  const confirm = async () => {
    if (pending) return;
    setPending(true);
    try {
      const result = await deleteAccountAction();
      if (!result.ok) {
        setPending(false);
        setOpen(false);
        toast.error(t.perfil.deleteLastAdmin);
        return;
      }
    } catch {
      setPending(false);
      setOpen(false);
      toast.error(t.perfil.deleteFailed);
      return;
    }
    await signOut({ redirect: false });
    setOpen(false);
    router.push("/");
    toast(t.perfil.deleted);
  };

  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-border p-4">
      <p className="font-display m-0 text-[16px] font-bold">{t.perfil.deleteTitle}</p>
      <p className="m-0 text-[13px] text-muted">
        {t.perfil.deleteBody}
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pressable hover-border flex h-12 items-center justify-center rounded-xl border border-border font-semibold text-negative"
      >
        {t.perfil.deleteButton}
      </button>
      <ConfirmDialog
        open={open}
        title={t.perfil.deleteConfirmTitle}
        message={t.perfil.deleteConfirmMessage}
        confirmLabel={pending ? t.perfil.deleting : t.perfil.deleteConfirmYes}
        onConfirm={() => void confirm()}
        onCancel={() => !pending && setOpen(false)}
      />
    </section>
  );
}
