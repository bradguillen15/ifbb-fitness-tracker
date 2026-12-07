"use client";

import type { HomeImage } from "@/domain/homeImages";
import { useI18n } from "@/hooks/useLocale";

/** Visible attribution for an Unsplash photo: "Photo: <author> / Unsplash", both linked. */
export function PhotoCredit({ image, className = "" }: { image: HomeImage; className?: string }) {
  const { t } = useI18n();
  const link = "text-muted underline underline-offset-2 hover:text-text";
  return (
    <p className={`m-0 text-[11px] text-muted ${className}`}>
      {t.home.photoBy}{" "}
      <a href={image.authorUrl} target="_blank" rel="noopener noreferrer" className={link}>
        {image.author}
      </a>{" "}
      /{" "}
      <a href="https://unsplash.com" target="_blank" rel="noopener noreferrer" className={link}>
        Unsplash
      </a>
    </p>
  );
}
