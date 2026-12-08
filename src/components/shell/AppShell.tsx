"use client";

import { Suspense } from "react";
import { Toaster } from "sonner";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { GuestDataPrompt } from "@/components/auth/GuestDataPrompt";
import { Drawer } from "./Drawer";
import { DrawerProvider } from "./DrawerContext";
import { NavPanel } from "./NavPanel";
import { useTheme } from "@/hooks/useTheme";

/**
 * Mobile-first column with the side menu and the toast host. From lg (1024px) the menu
 * becomes a persistent sidebar and the content area widens; below it the drawer is used.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <AuthProvider>
      <DrawerProvider>
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[272px] lg:block">
          {/* usePathname() is request data on dynamic routes (/equipos/[id]): the menu streams in. */}
          <Suspense fallback={<div className="h-full border-r border-border bg-surface-menu" />}>
            <NavPanel className="h-full" />
          </Suspense>
        </aside>
        <main className="lg:pl-[272px]">
          <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-4 px-5 py-6 md:max-w-[640px] lg:max-w-[1184px] lg:gap-6 lg:px-8 lg:py-8">
            {children}
          </div>
        </main>
        <Suspense fallback={null}>
          <Drawer />
        </Suspense>
        <GuestDataPrompt />
        <Toaster
          theme={theme}
          position="top-center"
          toastOptions={{
            style: {
              background: "var(--surface)",
              border: "1px solid var(--border)",
              color: "var(--text)",
              fontFamily: "inherit",
            },
          }}
        />
      </DrawerProvider>
    </AuthProvider>
  );
}
