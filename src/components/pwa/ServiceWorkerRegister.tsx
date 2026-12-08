"use client";

import { useEffect } from "react";

/**
 * Registers the service worker once the page has loaded. Production only, so dev servers and HMR
 * are never intercepted; `NEXT_PUBLIC_ENABLE_SW=1` opts a non-production build in.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    const enabled = process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_ENABLE_SW === "1";
    if (!enabled || !("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Offline support is an enhancement; failing to register must never surface to the user.
      });
    };
    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);
  return null;
}
