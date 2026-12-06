"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shell/PageHeader";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { FORM_CARD_CLASS, NarrowPage } from "@/components/ui/NarrowPage";
import { formatDateEs, todayISO } from "@/domain/dates";
import { MAX_BODY_WEIGHT_KG, MIN_BODY_WEIGHT_KG } from "@/domain/limits";
import type { BodyWeightEntry, CategoryId, Profile, Sex } from "@/domain/types";
import { useAppData } from "@/hooks/useAppData";

const fieldClass =
  "h-11 rounded-[10px] border border-border bg-surface px-3 lg:bg-bg text-[14px] text-text font-[inherit]";

function parseKg(raw: string): number | null {
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) && n >= MIN_BODY_WEIGHT_KG && n <= MAX_BODY_WEIGHT_KG ? Math.round(n * 10) / 10 : null;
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
  const [weights, setWeights] = useState<BodyWeightEntry[]>(profile?.bodyWeights ?? []);
  const [weightInput, setWeightInput] = useState("");
  const [weightDate, setWeightDate] = useState(() => todayISO());
  const [error, setError] = useState<string | null>(null);

  const addWeight = () => {
    const kg = parseKg(weightInput);
    if (kg === null) {
      setError(`Escribe un peso válido en kg (entre ${MIN_BODY_WEIGHT_KG} y ${MAX_BODY_WEIGHT_KG}).`);
      return;
    }
    if (!weightDate) {
      setError("Elige la fecha del peso.");
      return;
    }
    setError(null);
    setWeights((prev) => [...prev.filter((w) => w.date !== weightDate), { date: weightDate, kg }]);
    setWeightInput("");
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!sex) {
      setError("Elige tu sexo: define los pesos de cada ejercicio.");
      return;
    }
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        sex,
        mainCategory,
        bodyWeights: [...weights].sort((a, b) => (a.date < b.date ? -1 : 1)),
      });
      toast.success("Perfil guardado");
    } catch {
      setError("No se pudo guardar el perfil. Intenta de nuevo.");
    }
  };

  const sortedWeights = [...weights].sort((a, b) => (a.date < b.date ? 1 : -1));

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

      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="mb-1.5 p-0 text-[12px] text-muted">Sexo</legend>
        <div className="flex gap-2">
          {(
            [
              ["male", "Hombre"],
              ["female", "Mujer"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={sex === value}
              onClick={() => setSex(value)}
              className={`pressable h-11 flex-1 rounded-[10px] border font-semibold ${
                sex === value
                  ? "border-text bg-text text-bg"
                  : "hover-border border-border bg-surface text-text lg:bg-bg"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[12px] text-muted">
          Define los pesos de los ejercicios. Las sesiones ya registradas conservan los suyos.
        </span>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] text-muted">Categoría principal</span>
        <CategoryPills
          size="lg"
          value={mainCategory}
          onChange={(v) => v !== "all" && setMainCategory(v)}
        />
      </div>

      <section className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4 lg:bg-bg">
        <p className="font-display m-0 text-[16px] font-bold">Peso corporal</p>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="peso-p" className="text-[12px] text-muted">
              Peso (kg)
            </label>
            <input
              id="peso-p"
              inputMode="decimal"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addWeight();
                }
              }}
              placeholder="72.5"
              className={`${fieldClass} tnum w-full min-w-0 bg-bg lg:bg-surface`}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="peso-fecha-p" className="text-[12px] text-muted">
              Fecha
            </label>
            <input
              id="peso-fecha-p"
              type="date"
              value={weightDate}
              onChange={(e) => setWeightDate(e.target.value)}
              className={`${fieldClass} w-full min-w-0 bg-bg px-2 lg:bg-surface`}
            />
          </div>
          <button
            type="button"
            onClick={addWeight}
            className="pressable hover-accent h-11 rounded-[10px] bg-accent px-4 font-bold text-bg"
          >
            Añadir
          </button>
        </div>
        {sortedWeights.length === 0 ? (
          <p className="m-0 text-[12px] text-muted">
            Opcional. Cada sesión guarda tu peso vigente ese día.
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {sortedWeights.map((w) => (
              <li
                key={w.date}
                className="flex min-h-11 items-center justify-between border-b text-[13px]"
                style={{ borderBottomColor: "var(--divider-soft)" }}
              >
                <span className="text-muted">{formatDateEs(w.date)}</span>
                <span className="flex items-center gap-3">
                  <span className="tnum font-semibold">{w.kg} kg</span>
                  <button
                    type="button"
                    aria-label={`Quitar el peso del ${formatDateEs(w.date)}`}
                    onClick={() => setWeights((prev) => prev.filter((x) => x.date !== w.date))}
                    className="pressable size-11 text-negative"
                  >
                    ✕
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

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
