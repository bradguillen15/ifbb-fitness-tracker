"use client";

import { useI18n } from "@/hooks/useLocale";

export function LoadingBlock({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <p role="status" className="m-0 flex items-center justify-center gap-2 py-10 text-[13px] text-muted">
      <span className="spinner" aria-hidden="true" />
      {label ?? t.ui.loading}
    </p>
  );
}
