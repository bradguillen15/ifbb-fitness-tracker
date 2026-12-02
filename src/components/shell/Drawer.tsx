"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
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
  const router = useRouter();
  const auth = useAuth();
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

  const logout = async () => {
    await signOut({ redirect: false });
    close({ restoreFocus: false });
    router.push("/");
    toast("Sesión cerrada");
  };

  const accountButtonClass =
    "pressable hover-border flex min-h-12 items-center justify-center rounded-[10px] border font-semibold text-text no-underline";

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
          {auth.status === "user" ? (
            <div className="flex flex-col gap-2">
              <div className="px-2">
                <p className="m-0 truncate text-[14px] font-semibold">{auth.user.name}</p>
                <p className="m-0 truncate text-[12px] text-muted">{auth.user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className={`${accountButtonClass} border-border`}
              >
                Cerrar sesión
              </button>
            </div>
          ) : auth.status === "guest" ? (
            <div className="flex flex-col gap-2">
              <Link
                href="/registro"
                className={`${accountButtonClass} border-accent`}
                onClick={() => close({ restoreFocus: false })}
              >
                Crear cuenta
              </Link>
              <Link
                href="/ingresar"
                className={`${accountButtonClass} border-border`}
                onClick={() => close({ restoreFocus: false })}
              >
                Ingresar
              </Link>
            </div>
          ) : null}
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
