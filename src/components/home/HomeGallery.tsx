"use client";

import Image from "next/image";
import { homeImage } from "@/domain/homeImages";
import { useI18n } from "@/hooks/useLocale";
import { PhotoCredit } from "./PhotoCredit";

const GALLERY = [homeImage("ropes"), homeImage("gym"), homeImage("rope")];

/** Three training photos below the fold: lazy-loaded, each with its credit. */
export function HomeGallery() {
  const { t } = useI18n();
  return (
    <section
      aria-labelledby="galeria-heading"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:p-6"
    >
      <h2 id="galeria-heading" className="font-display m-0 text-[18px] font-bold">
        {t.home.galleryTitle}
      </h2>
      <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3">
        {GALLERY.map((image) => (
          <li key={image.id} className="flex flex-col gap-1.5">
            <div className="relative aspect-[3/2] overflow-hidden rounded-[10px] bg-bg">
              <Image
                src={image.src}
                alt={t.home.images[image.altKey]}
                fill
                loading="lazy"
                sizes="(min-width: 1024px) 300px, (min-width: 640px) 30vw, 100vw"
                className="object-cover"
              />
            </div>
            <PhotoCredit image={image} />
          </li>
        ))}
      </ul>
    </section>
  );
}
