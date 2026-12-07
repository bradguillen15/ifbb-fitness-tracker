/**
 * Photos shown on the home. All come from Unsplash and are used under the Unsplash License
 * (https://unsplash.com/license): free for commercial use without permission. They are
 * hotlinked (nothing is stored in the repo) through `next/image`; the host is allowed in
 * `next.config.ts` (`images.remotePatterns`). Never add images from ifbbfitnesschallenge.com
 * or any other copyrighted source.
 */
export type HomeImageId = "hero" | "ropes" | "gym" | "rope";

export interface HomeImage {
  id: HomeImageId;
  /** Sized (`w=1600`) so the optimizer never downloads the multi-megabyte original. */
  src: string;
  /** Key under `home.images` in the dictionaries. */
  altKey: HomeImageId;
  author: string;
  authorUrl: string;
}

const sized = (photoId: string) =>
  `https://images.unsplash.com/photo-${photoId}?w=1600&q=75&auto=format&fit=crop`;

export const HOME_IMAGES: readonly HomeImage[] = [
  {
    id: "hero",
    src: sized("1601422407692-ec4eeec1d9b3"),
    altKey: "hero",
    author: "Alonso Reyes",
    authorUrl: "https://unsplash.com/@alonsoreyes",
  },
  {
    id: "ropes",
    src: sized("1599058917212-d750089bc07e"),
    altKey: "ropes",
    author: "Karsten Winegeart",
    authorUrl: "https://unsplash.com/@_karsten",
  },
  {
    id: "gym",
    src: sized("1546749876-2088f8b19e09"),
    altKey: "gym",
    author: "Photo Genius",
    authorUrl: "https://unsplash.com/@photogeniusmaster",
  },
  {
    id: "rope",
    src: sized("1434596922112-19c563067271"),
    altKey: "rope",
    author: "Scott Webb",
    authorUrl: "https://unsplash.com/@scottwebb",
  },
];

export function homeImage(id: HomeImageId): HomeImage {
  const image = HOME_IMAGES.find((i) => i.id === id);
  if (!image) throw new Error(`Unknown home image: ${id}`);
  return image;
}
