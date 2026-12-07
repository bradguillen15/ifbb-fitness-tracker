/** Official IFBB Fitness Challenge pages. Labels are UI copy (Spanish until i18n lands). */
export interface IfbbLink {
  id: string;
  label: string;
  description: string;
  href: string;
}

const SITE = "https://ifbbfitnesschallenge.com";

export const IFBB_LINKS: readonly IfbbLink[] = [
  {
    id: "site",
    label: "Sitio oficial",
    description: "Noticias e información del IFBB Fitness Challenge.",
    href: `${SITE}/`,
  },
  {
    id: "events",
    label: "Calendario de eventos",
    description: "Fechas, sedes y horarios de las competencias.",
    href: `${SITE}/events/list/`,
  },
  {
    id: "calendar-2026",
    label: "Calendario tentativo 2026 (PDF)",
    description: "Calendario tentativo de la temporada 2026.",
    href: `${SITE}/wp-content/uploads/2026/04/calendar-Fitness-Challenge-2026-1.pdf`,
  },
  {
    id: "competition-system",
    label: "Sistema de competencia",
    description: "Cómo se organiza y se puntúa una competencia.",
    href: `${SITE}/competition-system`,
  },
  {
    id: "rules",
    label: "Reglas",
    description: "Reglas oficiales del circuito.",
    href: `${SITE}/rules`,
  },
  {
    id: "categories",
    label: "Categorías",
    description: "Categorías por sexo y edad.",
    href: `${SITE}/categories`,
  },
  {
    id: "gold-level",
    label: "Nivel oro",
    description: "Requisitos y ejercicios del nivel oro.",
    href: `${SITE}/gold-level`,
  },
  {
    id: "silver-level",
    label: "Nivel plata",
    description: "Requisitos y ejercicios del nivel plata.",
    href: `${SITE}/silver-level`,
  },
  {
    id: "bronze-level",
    label: "Nivel bronce",
    description: "Requisitos y ejercicios del nivel bronce.",
    href: `${SITE}/bronze-level`,
  },
  {
    id: "about",
    label: "Acerca del Fitness Challenge",
    description: "Historia y objetivos de la competencia.",
    href: `${SITE}/about-fitness-challenge`,
  },
  {
    id: "regulation-es",
    label: "Reglamento técnico 2026 (ES, PDF)",
    description: "Reglamento técnico oficial en español.",
    href: `${SITE}/wp-content/uploads/2026/03/TECHNICAL-REGULATION-SP-2026-baja.pdf`,
  },
  {
    id: "regulation-en",
    label: "Reglamento técnico 2026 (EN, PDF)",
    description: "Reglamento técnico oficial en inglés.",
    href: `${SITE}/wp-content/uploads/2026/03/TECHNICAL-REGULATION-IN-2026-REDUCIDO.pdf`,
  },
];
