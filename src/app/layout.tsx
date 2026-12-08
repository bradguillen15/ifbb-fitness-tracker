import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { NO_FLASH_SCRIPT } from "@/components/theme/noFlashScript";
import { NO_FLASH_LANG_SCRIPT } from "@/i18n/noFlashLangScript";
import { AppShell } from "@/components/shell/AppShell";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { IosInstallHint } from "@/components/pwa/IosInstallHint";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Fitness Challenge Tracker",
  description:
    "Registra tus sesiones del circuito IFBB Fitness Challenge y mira tu progreso.",
  applicationName: "IFBB Fitness Tracker",
  appleWebApp: {
    capable: true,
    title: "IFBB Tracker",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  // The default theme is dark and browser chrome cannot read the in-app choice, so a light
  // choice still gets the dark address bar. A single value keeps the static layout simple.
  themeColor: "#0F1115",
  colorScheme: "light dark",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // data-theme and lang are set by inline scripts before hydration, hence suppressHydrationWarning.
    // The server HTML is static and Spanish; the script corrects `lang` before first paint.
    <html lang="es" className={`${inter.variable} ${spaceGrotesk.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH_LANG_SCRIPT }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
        <ServiceWorkerRegister />
        <IosInstallHint />
      </body>
    </html>
  );
}
