"use client";

import { RegisterButton } from "@/components/ui/RegisterButton";
import { useI18n } from "@/hooks/useLocale";

/** Closing call to action: go and log a session. Same for guests and signed-in users. */
export function HomeCta() {
  const { t } = useI18n();
  return (
    <section
      aria-labelledby="cta-heading"
      className="flex flex-col items-start gap-3 rounded-2xl border border-border bg-surface p-4 lg:flex-row lg:items-center lg:justify-between lg:p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id="cta-heading" className="font-display m-0 text-[18px] font-bold">
          {t.home.cta.title}
        </h2>
        <p className="m-0 text-[14px] text-muted">{t.home.cta.text}</p>
      </div>
      <RegisterButton placement="inline" />
    </section>
  );
}
