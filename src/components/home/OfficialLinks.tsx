"use client";

import { IFBB_LINKS } from "@/domain/ifbbLinks";
import { useI18n } from "@/hooks/useLocale";

/** Links to the official IFBB pages; every link opens in a new tab. */
export function OfficialLinks() {
  const { t } = useI18n();
  return (
    <section
      aria-labelledby="enlaces-heading"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:p-6"
    >
      <h2 id="enlaces-heading" className="font-display m-0 text-[18px] font-bold">
        {t.home.linksTitle}
      </h2>
      <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
        {IFBB_LINKS.map((link) => (
          <li key={link.id}>
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="hover-border flex h-full flex-col gap-0.5 rounded-[10px] border border-border bg-bg p-3 text-text no-underline"
            >
              <span className="text-[14px] font-semibold">{t.ifbbLinks[link.id].label} ↗</span>
              <span className="text-[12px] text-muted">{t.ifbbLinks[link.id].description}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
