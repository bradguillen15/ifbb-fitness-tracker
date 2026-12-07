"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { useAuth } from "@/hooks/useAuth";

const MAIN_LINKS = [
  { href: "/", label: "Inicio" },
  { href: "/registrar", label: "Registrar sesión" },
  { href: "/historial", label: "Historial" },
  { href: "/peso", label: "Peso corporal" },
  { href: "/perfil", label: "Perfil" },
] as const;

/** Shown to admins only; the page itself checks the role again on the server. */
const ADMIN_LINK = { href: "/admin", label: "Administración" } as const;

interface NavPanelProps {
  /** Called after a link or account action is used (the drawer closes itself). */
  onNavigate?: () => void;
  className?: string;
  ref?: React.Ref<HTMLElement>;
}

/** Navigation links and account actions, shared by the mobile drawer and the desktop sidebar. */
export function NavPanel({ onNavigate, className = "", ref }: NavPanelProps) {
  const pathname = usePathname();
  const router = useRouter();
  const auth = useAuth();

  const links = auth.status === "user" && auth.user.role === "admin" ? [...MAIN_LINKS, ADMIN_LINK] : MAIN_LINKS;

  const logout = async () => {
    await signOut({ redirect: false });
    onNavigate?.();
    router.push("/");
    toast("Sesión cerrada");
  };

  const accountButtonClass =
    "pressable hover-border flex min-h-12 items-center justify-center rounded-[10px] border font-semibold text-text no-underline";

  return (
    <nav
      ref={ref}
      aria-label="Menú principal"
      className={`box-border flex flex-col gap-1.5 border-r border-border bg-surface-menu px-4 py-6 ${className}`}
    >
      <p className="font-display mx-2 mb-4 text-[20px] font-bold">Fitness Challenge</p>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={pathname === link.href ? "page" : undefined}
          className={`pressable hover-surface flex min-h-12 items-center rounded-[10px] px-3 text-text no-underline ${
            pathname === link.href ? "bg-border font-semibold" : ""
          }`}
          onClick={onNavigate}
        >
          {link.label}
        </Link>
      ))}
      <div className="flex-1" />
      <ThemeToggle />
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
          <Link href="/registro" className={`${accountButtonClass} border-accent`} onClick={onNavigate}>
            Crear cuenta
          </Link>
          <Link href="/ingresar" className={`${accountButtonClass} border-border`} onClick={onNavigate}>
            Ingresar
          </Link>
        </div>
      ) : null}
    </nav>
  );
}
