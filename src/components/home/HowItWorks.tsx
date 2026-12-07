"use client";

import { useI18n } from "@/hooks/useLocale";

/** Static explainer: the three steps from choosing a level to tracking progress. */
export function HowItWorks() {
  const { t } = useI18n();
  return (
    <section
      aria-labelledby="como-funciona-heading"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:p-6"
    >
      <h2 id="como-funciona-heading" className="font-display m-0 text-[18px] font-bold">
        {t.home.howItWorks.title}
      </h2>
      <ol className="m-0 flex list-none flex-col gap-2 p-0 lg:grid lg:grid-cols-3">
        {t.home.howItWorks.steps.map((step, i) => (
          <li key={step.title} className="flex gap-3 rounded-[10px] bg-bg p-3 text-[13px]">
            <span
              aria-hidden
              className="font-display flex size-7 flex-none items-center justify-center rounded-full bg-accent text-[14px] font-bold text-bg"
            >
              {i + 1}
            </span>
            <span className="flex flex-col gap-1">
              <span className="font-semibold">{step.title}</span>
              <span className="text-muted">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
