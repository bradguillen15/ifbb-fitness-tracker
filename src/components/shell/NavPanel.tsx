"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import { LanguageToggle } from "@/components/i18n/LanguageToggle";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useLocale";
import { usePendingInvitationCount } from "@/hooks/usePendingInvitations";

const MAIN_LINKS = [
  { href: "/", label: "home" },
  { href: "/registrar", label: "register" },
  { href: "/historial", label: "history" },
  { href: "/peso", label: "bodyWeight" },
  { href: "/equipos", label: "teams" },
  { href: "/perfil", label: "profile" },
] as const;

/** Shown to admins only; the page itself checks the role again on the server. */
const ADMIN_LINK = { href: "/admin", label: "admin" } as const;

/** A link is current on its own page and below it (a team page keeps "Equipos" highlighted). */
function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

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
  const { t } = useI18n();
  const pendingInvitations = usePendingInvitationCount(auth.status === "user" ? auth.user.id : undefined);

  const links = auth.status === "user" && auth.user.role === "admin" ? [...MAIN_LINKS, ADMIN_LINK] : MAIN_LINKS;

  const logout = async () => {
    await signOut({ redirect: false });
    onNavigate?.();
    router.push("/");
    toast(t.nav.signedOut);
  };

  const accountButtonClass =
    "pressable hover-border flex min-h-12 items-center justify-center rounded-[10px] border font-semibold text-text no-underline";

  return (
    <nav
      ref={ref}
      aria-label={t.nav.mainMenu}
      className={`box-border flex flex-col gap-1.5 border-r border-border bg-surface-menu px-4 py-6 ${className}`}
    >
      <p className="font-display mx-2 mb-4 text-[20px] font-bold">{t.nav.appName}</p>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={isActive(pathname, link.href) ? "page" : undefined}
          className={`pressable hover-surface flex min-h-12 items-center rounded-[10px] px-3 text-text no-underline ${
            isActive(pathname, link.href) ? "bg-border font-semibold" : ""
          }`}
          onClick={onNavigate}
        >
          {t.nav[link.label]}
          {link.href === "/equipos" && pendingInvitations > 0 && (
            <>
              <span
                aria-hidden="true"
                className="tnum ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-[12px] font-bold text-bg"
              >
                {pendingInvitations}
              </span>
              <span className="sr-only">{t.nav.pendingInvitations(pendingInvitations)}</span>
            </>
          )}
        </Link>
      ))}
      <div className="flex-1" />
      <ThemeToggle />
      <LanguageToggle />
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
            {t.nav.signOut}
          </button>
        </div>
      ) : auth.status === "guest" ? (
        <div className="flex flex-col gap-2">
          <Link href="/registro" className={`${accountButtonClass} border-accent`} onClick={onNavigate}>
            {t.nav.createAccount}
          </Link>
          <Link href="/ingresar" className={`${accountButtonClass} border-border`} onClick={onNavigate}>
            {t.nav.signIn}
          </Link>
        </div>
      ) : null}
    </nav>
  );
}
