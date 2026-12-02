"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { showComingSoon } from "@/lib/toasts";
import { useDrawer } from "./DrawerContext";

const MAIN_LINKS = [
  { href: "/", label: "Inicio" },
  { href: "/registrar", label: "Registrar sesión" },
  { href: "/historial", label: "Historial" },
  { href: "/perfil", label: "Perfil" },
] as const;

const DATA_LINKS = [
  { href: "/exportar", label: "Exportar datos" },
  { href: "/importar", label: "Importar datos" },
] as const;

const FOCUSABLE = "a[href], button:not([disabled])";

export function Drawer() {
  const { isOpen, close } = useDrawer();
  const pathname = usePathname();
  const panelRef = useRef<HTMLElement>(null);

  // Focus moves into the drawer on open; the context returns it on close.
  useEffect(() => {
    if (isOpen) panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }, [isOpen]);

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

  const linkClass = (href: string) =>
    `pressable hover-surface flex min-h-12 items-center rounded-[10px] px-3 no-underline ${
      pathname === href ? "bg-border font-semibold" : ""
    } text-text`;

  const renderLink = (link: { href: string; label: string }) => (
    <Link
      key={link.href}
      href={link.href}
      aria-current={pathname === link.href ? "page" : undefined}
      className={linkClass(link.href)}
      onClick={() => close({ restoreFocus: false })}
    >
      {link.label}
    </Link>
  );

  return (
    <div
      className="drawer-root pointer-events-none fixed inset-y-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 overflow-hidden data-[open=true]:pointer-events-auto"
      data-open={isOpen}
      inert={!isOpen}
    >
      <div className="absolute inset-0 flex">
        <nav
          ref={panelRef}
          aria-label="Menú principal"
          className="drawer-panel box-border flex w-[280px] max-w-[85%] flex-col gap-1.5 border-r border-border bg-surface-menu px-4 py-6"
        >
          <p className="font-display mx-2 mb-4 text-[20px] font-bold">Fitness Challenge</p>
          {MAIN_LINKS.map(renderLink)}
          <div className="my-2.5 h-px bg-border" />
          {DATA_LINKS.map(renderLink)}
          <div className="flex-1" />
          <button
            type="button"
            onClick={showComingSoon}
            className="pressable flex min-h-12 flex-col items-center justify-center rounded-[10px] border border-accent font-semibold text-text"
          >
            Crear cuenta
            <span className="text-[11px] font-normal text-muted">Próximamente</span>
          </button>
        </nav>
        <button
          type="button"
          aria-label="Cerrar menú"
          tabIndex={-1}
          onClick={() => close()}
          className="drawer-backdrop flex-1 border-none"
        />
      </div>
    </div>
  );
}
