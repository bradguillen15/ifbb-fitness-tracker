"use client";

import { useEffect, useId, useRef } from "react";
import { useI18n } from "@/hooks/useLocale";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Modal built on the native <dialog>: focus trap and Escape come for free. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-40px)] max-w-[360px] rounded-2xl border border-border bg-surface p-5 text-text backdrop:bg-black/60"
    >
      <h2 id={titleId} className="font-display m-0 text-[18px] font-bold">
        {title}
      </h2>
      <p className="mt-2 mb-5 text-[14px] text-muted">{message}</p>
      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="pressable hover-border h-12 flex-1 rounded-xl border border-border font-semibold text-text"
        >
          {cancelLabel ?? t.common.cancel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="pressable hover-accent h-12 flex-1 rounded-xl bg-accent font-bold text-bg"
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
