"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

interface DrawerApi {
  isOpen: boolean;
  open: () => void;
  close: (options?: { restoreFocus?: boolean }) => void;
}

const DrawerContext = createContext<DrawerApi | null>(null);

export function DrawerProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLElement | null>(null);

  const open = useCallback(() => {
    triggerRef.current = document.activeElement as HTMLElement | null;
    setIsOpen(true);
  }, []);

  const close = useCallback((options?: { restoreFocus?: boolean }) => {
    setIsOpen(false);
    const trigger = triggerRef.current;
    triggerRef.current = null;
    if (options?.restoreFocus !== false && trigger && document.contains(trigger)) {
      trigger.focus();
    }
  }, []);

  const value = useMemo(() => ({ isOpen, open, close }), [isOpen, open, close]);
  return <DrawerContext.Provider value={value}>{children}</DrawerContext.Provider>;
}

export function useDrawer(): DrawerApi {
  const ctx = useContext(DrawerContext);
  if (!ctx) throw new Error("useDrawer must be used inside DrawerProvider");
  return ctx;
}
