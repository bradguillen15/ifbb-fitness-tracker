"use client";

import Link from "next/link";
import { useI18n } from "@/hooks/useLocale";

/**
 * Full-width button at the bottom on phones, a compact one in the header on desktop, or an
 * always-visible one inside a content block (`inline`).
 */
export function RegisterButton({ placement }: { placement: "header" | "bottom" | "inline" }) {
  const { t } = useI18n();
  const layout = {
    header: "hidden h-12 rounded-xl px-5 text-[15px] lg:flex",
    bottom: "h-14 rounded-2xl text-[16px] lg:hidden",
    inline: "h-12 rounded-xl px-6 text-[15px]",
  }[placement];
  return (
    <Link
      href="/registrar"
      className={`pressable hover-accent flex items-center justify-center bg-accent font-bold text-bg no-underline ${layout}`}
    >
      {t.home.registerCta}
    </Link>
  );
}
