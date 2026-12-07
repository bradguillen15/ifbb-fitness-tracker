"use client";

import { useEffect, useRef } from "react";
import { useI18n } from "@/hooks/useLocale";
import { useDrawer } from "./DrawerContext";
import { NavPanel } from "./NavPanel";

const FOCUSABLE = "a[href], button:not([disabled])";

export function Drawer() {
  const { isOpen, close } = useDrawer();
  const { t } = useI18n();
  const panelRef = useRef<HTMLElement>(null);

  // Focus moves into the drawer on open; the context returns it on close.
  useEffect(() => {
    if (isOpen) panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }, [isOpen]);

  // The drawer is hidden from lg up (the sidebar takes over): release the scroll lock.
  useEffect(() => {
    if (!isOpen) return;
    const query = window.matchMedia("(min-width: 1024px)");
    const onChange = () => query.matches && close({ restoreFocus: false });
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [isOpen, close]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const items = panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, close]);

  return (
    <div
      className="drawer-root pointer-events-none fixed inset-y-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 overflow-hidden data-[open=true]:pointer-events-auto md:max-w-[640px] lg:hidden"
      data-open={isOpen}
      inert={!isOpen}
    >
      <div className="absolute inset-0 flex">
        <NavPanel
          ref={panelRef}
          onNavigate={() => close({ restoreFocus: false })}
          className="drawer-panel w-[280px] max-w-[85%]"
        />
        <button
          type="button"
          aria-label={t.ui.closeMenu}
          tabIndex={-1}
          onClick={() => close()}
          className="drawer-backdrop flex-1 border-none"
        />
      </div>
    </div>
  );
}
