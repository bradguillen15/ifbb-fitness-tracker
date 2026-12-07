"use client";

import { PageHeader } from "@/components/shell/PageHeader";
import { useI18n } from "@/hooks/useLocale";
import { HomeInfo } from "./HomeInfo";

/** Purely informative: it never reads user data, so it looks the same for guests and accounts. */
export function HomeScreen() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t.home.title} />
      <p className="m-0 text-[15px] text-muted lg:text-[16px]">{t.home.tagline}</p>
      <HomeInfo />
    </>
  );
}
