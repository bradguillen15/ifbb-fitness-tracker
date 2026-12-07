export type IfbbLinkId =
  | "site"
  | "events"
  | "calendar-2026"
  | "competition-system"
  | "rules"
  | "categories"
  | "gold-level"
  | "silver-level"
  | "bronze-level"
  | "about"
  | "regulation-es"
  | "regulation-en";

/** Official IFBB Fitness Challenge pages. Labels and descriptions live in the i18n dictionaries. */
export interface IfbbLink {
  id: IfbbLinkId;
  href: string;
}

const SITE = "https://ifbbfitnesschallenge.com";

export const IFBB_LINKS: readonly IfbbLink[] = [
  {
    id: "site",
    href: `${SITE}/`,
  },
  {
    id: "events",
    href: `${SITE}/events/list/`,
  },
  {
    id: "calendar-2026",
    href: `${SITE}/wp-content/uploads/2026/04/calendar-Fitness-Challenge-2026-1.pdf`,
  },
  {
    id: "competition-system",
    href: `${SITE}/competition-system`,
  },
  {
    id: "rules",
    href: `${SITE}/rules`,
  },
  {
    id: "categories",
    href: `${SITE}/categories`,
  },
  {
    id: "gold-level",
    href: `${SITE}/gold-level`,
  },
  {
    id: "silver-level",
    href: `${SITE}/silver-level`,
  },
  {
    id: "bronze-level",
    href: `${SITE}/bronze-level`,
  },
  {
    id: "about",
    href: `${SITE}/about-fitness-challenge`,
  },
  {
    id: "regulation-es",
    href: `${SITE}/wp-content/uploads/2026/03/TECHNICAL-REGULATION-SP-2026-baja.pdf`,
  },
  {
    id: "regulation-en",
    href: `${SITE}/wp-content/uploads/2026/03/TECHNICAL-REGULATION-IN-2026-REDUCIDO.pdf`,
  },
];
