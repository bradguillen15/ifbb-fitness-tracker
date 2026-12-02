"use client";

import { useDrawer } from "./DrawerContext";

export function PageHeader({ title }: { title: string }) {
  const { open } = useDrawer();
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={open}
        aria-label="Abrir menú"
        className="pressable hover-border flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text"
      >
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      <h1 className="font-display m-0 text-[24px] font-bold">{title}</h1>
    </div>
  );
}
