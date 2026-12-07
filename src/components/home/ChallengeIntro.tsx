"use client";

import { CATEGORY_COLORS } from "@/domain/catalog";
import type { CategoryId } from "@/domain/types";
import { useI18n } from "@/hooks/useLocale";

const LEVELS: CategoryId[] = ["oro", "plata", "bronce"];

/** Static explainer: what the challenge is and its three levels. */
export function ChallengeIntro() {
  const { t } = useI18n();
  return (
    <section
      aria-labelledby="que-es-heading"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:p-6"
    >
      <h2 id="que-es-heading" className="font-display m-0 text-[18px] font-bold">
        {t.home.intro.title}
      </h2>
      <p className="m-0 text-[14px] text-muted">
        {t.home.intro.body}
      </p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 lg:grid lg:grid-cols-3">
        {LEVELS.map((id) => (
          <li
            key={id}
            className="flex flex-col gap-1 rounded-[10px] bg-bg p-3 text-[13px]"
          >
            <span className="flex items-center gap-2 font-semibold">
              <span
                aria-hidden
                className="size-2.5 rounded-full"
                style={{ background: CATEGORY_COLORS[id] }}
              />
              {t.categories[id]}
            </span>
            <span className="text-muted">{t.home.intro.levels[id]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
