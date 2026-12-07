"use client";

import { PageHeader } from "@/components/shell/PageHeader";
import { useI18n } from "@/hooks/useLocale";
import { HomeHero } from "./HomeHero";
import { HomeInfo } from "./HomeInfo";

/** Purely informative: it never reads user data, so it looks the same for guests and accounts. */
export function HomeScreen() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t.home.title} />
      <HomeHero />
      <HomeInfo />
    </>
  );
}
