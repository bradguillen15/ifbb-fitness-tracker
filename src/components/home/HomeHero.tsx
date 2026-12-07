"use client";

import Image from "next/image";
import { homeImage } from "@/domain/homeImages";
import { useI18n } from "@/hooks/useLocale";
import { PhotoCredit } from "./PhotoCredit";

const hero = homeImage("hero");

/** Hero photo with the tagline over a dark gradient (white text works in both themes). */
export function HomeHero() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-surface sm:aspect-[16/9] lg:aspect-[2/1]">
        {/* Above the fold: the only image that is preloaded instead of lazy. */}
        <Image
          src={hero.src}
          alt={t.home.images[hero.altKey]}
          fill
          preload
          sizes="(min-width: 1024px) 960px, 100vw"
          className="object-cover object-[50%_25%]"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4 pt-16 lg:p-6 lg:pt-24">
          <p className="font-display m-0 max-w-[560px] text-[20px] font-bold text-white lg:text-[28px]">
            {t.home.tagline}
          </p>
        </div>
      </div>
      <PhotoCredit image={hero} />
    </div>
  );
}
