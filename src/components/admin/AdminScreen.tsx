"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shell/PageHeader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { moveItem } from "@/domain/exercises";
import type { CatalogCategory, CatalogExercise } from "@/domain/types";
import type { AdminResult } from "@/server/admin/result";
import {
  reorderExercisesAction,
  replaceExerciseAction,
  setTiebreakAction,
  setUserRoleAction,
  updateExerciseAction,
} from "@/server/actions/admin";
import type { AdminCatalog, AdminUser } from "@/server/data/adminRepository";
import { useI18n } from "@/hooks/useLocale";
import { CategoryCard } from "./CategoryCard";
import type { ExerciseValues } from "./ExerciseForm";
import { UsersCard } from "./UsersCard";

interface AdminScreenProps {
  data: AdminCatalog;
  users: AdminUser[];
  currentUserId: string;
}

/**
 * Admin panel container. It only forwards intent to the Server Actions, which decide
 * everything (role, validation, invariants); the screen refreshes the server data afterwards.
 */
export function AdminScreen({ data, users, currentUserId }: AdminScreenProps) {
  const router = useRouter();
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState<AdminUser | null>(null);

  /** Runs one action, shows its outcome and refreshes. Resolves true on success. */
  const perform = async (task: () => Promise<AdminResult<unknown>>, success: string): Promise<boolean> => {
    setBusy(true);
    try {
      const result = await task();
      if (!result.ok) {
        toast.error(t.admin.errors[result.error]);
        if (result.error !== "invalid") router.refresh();
        return false;
      }
      toast.success(success);
      router.refresh();
      return true;
    } catch {
      toast.error(t.admin.saveFailed);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const edit = (exercise: CatalogExercise, values: ExerciseValues) =>
    perform(() => updateExerciseAction({ id: exercise.id, ...values }), t.admin.exerciseUpdated);

  const replace = (exercise: CatalogExercise, values: ExerciseValues) =>
    perform(() => replaceExerciseAction({ id: exercise.id, ...values }), t.admin.exerciseReplaced);

  const move = async (category: CatalogCategory, exercise: CatalogExercise, direction: -1 | 1) => {
    const ids = category.exercises.map((e) => e.id);
    const exerciseIds = moveItem(ids, ids.indexOf(exercise.id), direction);
    await perform(() => reorderExercisesAction({ categoryId: category.id, exerciseIds }), t.admin.orderUpdated);
  };

  const setTiebreak = async (category: CatalogCategory, exerciseId: string) => {
    await perform(() => setTiebreakAction({ categoryId: category.id, exerciseId }), t.admin.tiebreakUpdated);
  };

  const grant = async (user: AdminUser) => {
    await perform(() => setUserRoleAction({ userId: user.id, role: "admin" }), t.admin.nowAdmin(user.name));
  };

  const revoke = async (user: AdminUser) => {
    setRevoking(null);
    const done = await perform(
      () => setUserRoleAction({ userId: user.id, role: "competitor" }),
      t.admin.noLongerAdmin(user.name),
    );
    // Giving up your own role ends your access to this page.
    if (done && user.id === currentUserId) router.push("/");
  };

  return (
    <>
      <PageHeader title={t.admin.title} />
      <p className="m-0 text-[13px] text-muted">
        {t.admin.intro}
      </p>
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        {data.catalog.categories.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
            busy={busy}
            onEdit={edit}
            onReplace={replace}
            onMove={(exercise, direction) => move(category, exercise, direction)}
            onTiebreak={(exerciseId) => setTiebreak(category, exerciseId)}
          />
        ))}
      </div>
      {data.retired.length > 0 && (
        <section aria-label={t.admin.retiredTitle} className="flex flex-col gap-1.5 rounded-2xl border border-border p-4">
          <h2 className="font-display m-0 text-[16px] font-bold">{t.admin.retiredTitle}</h2>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-muted">
            {data.retired.map((e) => (
              <li key={e.id}>{e.name}</li>
            ))}
          </ul>
        </section>
      )}
      <UsersCard
        users={users}
        currentUserId={currentUserId}
        busy={busy}
        onGrant={(user) => void grant(user)}
        onRevoke={setRevoking}
      />
      <ConfirmDialog
        open={revoking !== null}
        title={t.admin.revokeTitle}
        message={
          revoking?.id === currentUserId ? t.admin.revokeSelf : t.admin.revokeOther(revoking?.name ?? null)
        }
        confirmLabel={t.admin.revokeConfirm}
        onConfirm={() => revoking && void revoke(revoking)}
        onCancel={() => setRevoking(null)}
      />
    </>
  );
}
