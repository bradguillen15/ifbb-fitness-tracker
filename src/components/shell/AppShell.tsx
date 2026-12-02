"use client";

import { Toaster } from "sonner";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { Drawer } from "./Drawer";
import { DrawerProvider } from "./DrawerContext";

/** Mobile-first column (max 480px, centered) with the side menu and the toast host. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <DrawerProvider>
        <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-4 px-5 py-6">
          {children}
        </div>
        <Drawer />
        <Toaster
          theme="dark"
          position="bottom-center"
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
