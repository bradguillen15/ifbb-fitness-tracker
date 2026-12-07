"use client";

import type { AdminUser } from "@/server/data/adminRepository";

interface UsersCardProps {
  users: AdminUser[];
  currentUserId: string;
  busy: boolean;
  onGrant: (user: AdminUser) => void;
  onRevoke: (user: AdminUser) => void;
}

/** Everyone with an account, with grant and revoke of the admin role. */
export function UsersCard({ users, currentUserId, busy, onGrant, onRevoke }: UsersCardProps) {
  const adminCount = users.filter((u) => u.role === "admin").length;
  const rowStyle = { borderBottomColor: "var(--divider-soft)" };

  return (
    <section aria-label="Administradores" className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-display m-0 text-[18px] font-bold">Usuarios y administradores</h2>
      <ul aria-label="Usuarios" className="m-0 flex list-none flex-col p-0">
        {users.map((user) => {
          const isAdmin = user.role === "admin";
          const lastAdmin = isAdmin && adminCount <= 1;
          return (
            <li
              key={user.id}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b py-1"
              style={rowStyle}
            >
              <div className="min-w-0 flex-1 py-1">
                <p className="m-0 truncate text-[14px] font-semibold">
                  {user.name}
                  {user.id === currentUserId ? " (tú)" : ""}
                </p>
                <p className="m-0 truncate text-[12px] text-muted">
                  {user.email} · {isAdmin ? "Administrador" : "Competidor"}
                </p>
              </div>
              {isAdmin ? (
                <button
                  type="button"
                  aria-label={`Quitar administrador a ${user.name}`}
                  disabled={busy || lastAdmin}
                  title={lastAdmin ? "Debe quedar al menos un administrador." : undefined}
                  onClick={() => onRevoke(user)}
                  className="pressable hover-border h-11 rounded-[10px] px-3 text-[13px] text-negative disabled:opacity-40"
                >
                  Quitar admin
                </button>
              ) : (
                <button
                  type="button"
                  aria-label={`Hacer administrador a ${user.name}`}
                  disabled={busy}
                  onClick={() => onGrant(user)}
                  className="pressable hover-border h-11 rounded-[10px] px-3 text-[13px] text-text disabled:opacity-40"
                >
                  Hacer admin
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
