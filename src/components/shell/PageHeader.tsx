"use client";

import { useI18n } from "@/hooks/useLocale";
import { useDrawer } from "./DrawerContext";

interface PageHeaderProps {
  title: string;
  /** Extra controls placed after the title (desktop toolbars). */
  children?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, children, className = "" }: PageHeaderProps) {
  const { open } = useDrawer();
  const { t } = useI18n();
  return (
    <div className={`flex flex-wrap items-center gap-3 lg:gap-4 ${className}`}>
      <button
        type="button"
        onClick={open}
        aria-label={t.ui.openMenu}
        className="pressable hover-border flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text lg:hidden"
      >
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      <h1 className="font-display m-0 text-[24px] font-bold lg:text-[30px]">{title}</h1>
      {children}
    </div>
  );
}
