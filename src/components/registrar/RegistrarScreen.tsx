"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shell/PageHeader";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { getCatalogStore } from "@/data/catalogStore";
import { createSession, updateSessionFields } from "@/domain/session";
import { getCategory, sameExercises } from "@/domain/catalog";
import { newId } from "@/domain/id";
import { STATION_COUNT } from "@/domain/types";
import { useAppData, useCatalog } from "@/hooks/useAppData";
import { useAuth } from "@/hooks/useAuth";
import { linkSessionAction, unlinkSessionAction } from "@/server/actions/teams";
import { useSessionTeamLinks } from "@/hooks/useSessionTeamLinks";
import { useI18n } from "@/hooks/useLocale";
import { useToday } from "@/hooks/useToday";
import { ProfileSetupForm } from "./ProfileSetupForm";
import { CatalogChangedError, SessionForm, type SessionFormValues } from "./SessionForm";

/** Container: wires the form to the catalog, the profile and the local store. */
export function RegistrarScreen() {
  const router = useRouter();
  const editId = useSearchParams().get("id");
  const { t } = useI18n();
  const { store, ready, data } = useAppData();
  const catalog = useCatalog();
  const today = useToday();
  const auth = useAuth();
  const teamLinks = useSessionTeamLinks(auth.status === "user" && editId !== null);
  // Cache Components keeps this route alive (hidden) after navigating away, so
  // the form would keep its old values. Bumping the key after a save remounts it.
  const [formVersion, setFormVersion] = useState(0);

  const associateTeam = async (sessionId: string, values: SessionFormValues) => {
    if (values.teamSessionId) {
      const linked = await linkSessionAction({ sessionId, teamSessionId: values.teamSessionId }).catch(() => null);
      if (!linked?.ok) toast.error(t.teams.formLinkFailed);
    } else if (values.unlinkTeam) {
      const unlinked = await unlinkSessionAction({ sessionId }).catch(() => null);
      if (!unlinked?.ok) toast.error(t.teams.formLinkFailed);
    }
  };

  const isEdit = editId !== null;
  const title = isEdit ? t.registrar.editTitle : t.registrar.createTitle;

  if (!ready || !catalog) {
    return (
      <>
        <PageHeader title={title} />
        <LoadingBlock />
      </>
    );
  }

  const profile = data.profile;
  if (!profile) {
    return (
      <>
        <PageHeader title={title} />
        <ProfileSetupForm onSave={(p) => store.saveProfile(p)} />
      </>
    );
  }

  const existing = isEdit ? data.sessions.find((s) => s.id === editId) : undefined;
  if (isEdit && !existing) {
    return (
      <>
        <PageHeader title={title} />
        <p className="m-0 text-[14px] text-muted">
          {t.registrar.notFound}
        </p>
        <Link href="/historial" className="link-accent font-semibold no-underline">
          {t.registrar.backToHistory}
        </Link>
      </>
    );
  }

  if (existing) {
    const initial: SessionFormValues = {
      date: existing.date,
      type: existing.type,
      categoryId: existing.categoryId,
      reps: existing.results.map((r) => r.reps),
      notes: existing.notes,
    };
    return (
      <>
        <PageHeader title={title} />
        <SessionForm
          key={`${existing.id}-${formVersion}`}
          mode="edit"
          catalog={catalog}
          sex={profile.sex}
          initial={initial}
          snapshotRows={existing.results.map((r) => ({
            id: r.exerciseId,
            name: r.name,
            weightKg: r.weightKg,
          }))}
          cancelHref="/historial"
          teamLinking={auth.status === "user"}
          linkedTeamSessionId={teamLinks.get(existing.id)?.teamSessionId ?? null}
          onSubmit={async (values) => {
            await store.upsertSession(
              updateSessionFields(existing, {
                date: values.date,
                type: values.type,
                reps: values.reps,
                notes: values.notes,
                bodyWeightHistory: profile.bodyWeights,
              }),
            );
            await associateTeam(existing.id, values);
            setFormVersion((v) => v + 1);
            toast.success(t.registrar.updated);
            router.push("/historial");
          }}
        />
      </>
    );
  }

  const initial: SessionFormValues = {
    date: today,
    type: "training",
    categoryId: profile.mainCategory,
    reps: Array<number | null>(STATION_COUNT).fill(null),
    notes: "",
  };

  return (
    <>
      <PageHeader title={title} />
      <SessionForm
        key={`create-${formVersion}`}
        mode="create"
        catalog={catalog}
        sex={profile.sex}
        initial={initial}
        cancelHref="/historial"
        teamLinking={auth.status === "user"}
        onSubmit={async (values) => {
          const category = getCategory(catalog, values.categoryId);
          if (!category) throw new Error("Unknown category");
          const sessionId = newId();
          const session = createSession({
            id: sessionId,
            date: values.date,
            category,
            type: values.type,
            sex: profile.sex,
            bodyWeightHistory: profile.bodyWeights,
            reps: values.reps,
            notes: values.notes,
          });
          try {
            await store.upsertSession(session);
          } catch (error) {
            // The server refuses exercises replaced since this page loaded the catalog.
            const fresh = await getCatalogStore().refresh();
            const current = fresh && getCategory(fresh, values.categoryId);
            if (current && !sameExercises(category, current)) throw new CatalogChangedError();
            throw error;
          }
          // The session is saved first; a failed association must not lose it.
          await associateTeam(sessionId, values);
          setFormVersion((v) => v + 1);
          toast.success(t.registrar.saved);
          router.push("/historial");
        }}
      />
    </>
  );
}
