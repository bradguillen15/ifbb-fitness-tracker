import type { MetadataRoute } from "next";

// Dark palette values from globals.css (--bg); keep in sync with the viewport themeColor.
const BACKGROUND = "#0f1115";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "IFBB Fitness Tracker",
    short_name: "IFBB Tracker",
    description: "Registra tus sesiones del circuito IFBB Fitness Challenge y mira tu progreso.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: BACKGROUND,
    theme_color: BACKGROUND,
    lang: "es",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
