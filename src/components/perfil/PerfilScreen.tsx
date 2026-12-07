"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { DeleteAccountSection } from "@/components/perfil/DeleteAccountSection";
import { PageHeader } from "@/components/shell/PageHeader";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { FORM_CARD_CLASS, NarrowPage } from "@/components/ui/NarrowPage";
import { SexPicker } from "@/components/ui/SexPicker";
import { MAX_HEIGHT_CM, MIN_HEIGHT_CM } from "@/domain/limits";
import type { CategoryId, Profile, Sex } from "@/domain/types";
import { useAppData } from "@/hooks/useAppData";

const fieldClass =
  "h-11 rounded-[10px] border border-border bg-surface px-3 lg:bg-bg text-[14px] text-text font-[inherit]";

/** Empty means no height; `undefined` means the text is not a valid height. */
function parseHeight(raw: string): number | null | undefined {
  if (!raw.trim()) return null;
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) && n >= MIN_HEIGHT_CM && n <= MAX_HEIGHT_CM ? Math.round(n * 10) / 10 : undefined;
}

export function PerfilScreen() {
  const { store, ready, data } = useAppData();
  if (!ready) {
    return (
      <>
        <PageHeader title="Perfil" />
        <LoadingBlock />
      </>
    );
  }
  // Remount the form if the stored profile changes underneath it.
  return (
    <NarrowPage>
      <PageHeader title="Perfil" />
      <ProfileForm
        key={data.profile ? JSON.stringify(data.profile) : "none"}
        profile={data.profile}
        onSave={(p) => store.saveProfile(p)}
      />
      <DeleteAccountSection />
    </NarrowPage>
  );
}

function ProfileForm({
  profile,
  onSave,
}: {
  profile: Profile | null;
  onSave: (profile: Profile) => Promise<void>;
}) {
  const [name, setName] = useState(profile?.name ?? "");
  const [sex, setSex] = useState<Sex | null>(profile?.sex ?? null);
  const [mainCategory, setMainCategory] = useState<CategoryId>(profile?.mainCategory ?? "bronce");
  const [heightInput, setHeightInput] = useState(profile?.heightCm?.toString() ?? "");
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!sex) {
      setError("Elige tu sexo: define los pesos de cada ejercicio.");
      return;
    }
    const heightCm = parseHeight(heightInput);
    if (heightCm === undefined) {
      setError(`Escribe una altura válida en cm (entre ${MIN_HEIGHT_CM} y ${MAX_HEIGHT_CM}).`);
      return;
    }
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        sex,
        mainCategory,
        ...(heightCm === null ? {} : { heightCm }),
        bodyWeights: profile?.bodyWeights ?? [],
      });
      toast.success("Perfil guardado");
    } catch {
      setError("No se pudo guardar el perfil. Intenta de nuevo.");
    }
  };

  return (
    <form onSubmit={submit} className={`flex flex-1 flex-col gap-4 ${FORM_CARD_CLASS}`} noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="nombre-p" className="text-[12px] text-muted">
          Nombre
        </label>
        <input
          id="nombre-p"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          className={fieldClass}
        />
      </div>

      <SexPicker
        value={sex}
        onChange={setSex}
        hint="Define los pesos de los ejercicios. Las sesiones ya registradas conservan los suyos."
      />

      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] text-muted">Categoría principal</span>
        <CategoryPills
          size="lg"
          value={mainCategory}
          onChange={(v) => v !== "all" && setMainCategory(v)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="altura-p" className="text-[12px] text-muted">
          Altura (cm, opcional)
        </label>
        <input
          id="altura-p"
          inputMode="decimal"
          value={heightInput}
          onChange={(e) => setHeightInput(e.target.value)}
          placeholder="175"
          className={`${fieldClass} tnum`}
        />
      </div>

      <p className="m-0 text-[13px] text-muted">
        Tu peso corporal tiene su propia sección.{" "}
        <Link href="/peso" className="link-accent inline-flex min-h-11 items-center font-semibold">
          Ir a Peso corporal
        </Link>
      </p>

      {error && (
        <p role="alert" className="m-0 text-[13px] text-negative">
          {error}
        </p>
      )}

      <div className="flex-1" />
      <button
        type="submit"
        className="pressable hover-accent flex h-14 items-center justify-center rounded-2xl bg-accent text-[16px] font-bold text-bg"
      >
        Guardar perfil
      </button>
    </form>
  );
}
