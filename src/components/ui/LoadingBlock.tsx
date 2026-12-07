"use client";

import { useI18n } from "@/hooks/useLocale";

export function LoadingBlock({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <p role="status" className="m-0 py-10 text-center text-[13px] text-muted">
      {label ?? t.ui.loading}
    </p>
  );
}
