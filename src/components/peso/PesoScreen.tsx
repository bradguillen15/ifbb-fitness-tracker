"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { LineChart } from "@/components/charts/LineChart";
import { PageHeader } from "@/components/shell/PageHeader";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { NarrowPage } from "@/components/ui/NarrowPage";
import {
  editWeight,
  parseBodyWeightKg,
  removeWeight,
  sortWeightsAsc,
  sortWeightsDesc,
  upsertWeight,
} from "@/domain/bodyWeight";
import { formatDateEs, todayISO } from "@/domain/dates";
import { MAX_BODY_WEIGHT_KG, MIN_BODY_WEIGHT_KG } from "@/domain/limits";
import type { BodyWeightEntry, Profile } from "@/domain/types";
import { useAppData } from "@/hooks/useAppData";

const fieldClass =
  "h-11 w-full min-w-0 rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text font-[inherit]";
const cardClass = "flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4";
const invalidKgMessage = `Escribe un peso válido en kg (entre ${MIN_BODY_WEIGHT_KG} y ${MAX_BODY_WEIGHT_KG}).`;

export function PesoScreen() {
  const { store, ready, data } = useAppData();
  const profile = data.profile;

  const save = async (bodyWeights: BodyWeightEntry[], message: string) => {
    if (!profile) return;
    try {
      await store.saveProfile({ ...profile, bodyWeights });
      toast.success(message);
    } catch {
      toast.error("No se pudo guardar el peso. Intenta de nuevo.");
    }
  };

  return (
    <NarrowPage>
      <PageHeader title="Peso corporal" />
      {!ready ? (
        <LoadingBlock />
      ) : !profile ? (
        <section className={cardClass}>
          <p className="m-0 text-[14px] text-muted">
            Antes de registrar tu peso completa tu perfil: elige tu sexo y tu categoría.
          </p>
          <Link href="/perfil" className="link-accent inline-flex min-h-11 items-center font-semibold">
            Ir a Perfil
          </Link>
        </section>
      ) : (
        <WeightSection profile={profile} onSave={save} />
      )}
    </NarrowPage>
  );
}

function WeightSection({
  profile,
  onSave,
}: {
  profile: Profile;
  onSave: (weights: BodyWeightEntry[], message: string) => Promise<void>;
}) {
  const weights = profile.bodyWeights;
  const ascending = useMemo(() => sortWeightsAsc(weights), [weights]);
  const descending = useMemo(() => sortWeightsDesc(weights), [weights]);
  const chartData = useMemo(() => ascending.map((w) => ({ value: w.kg, group: "kg" })), [ascending]);

  return (
    <>
      <AddForm
        onAdd={(entry) =>
          onSave(upsertWeight(weights, entry), weights.some((w) => w.date === entry.date) ? "Peso actualizado" : "Peso guardado")
        }
      />

      <section className={cardClass}>
        <p className="font-display m-0 text-[16px] font-bold">Evolución</p>
        <LineChart
          key={`${ascending.length}-${ascending.at(-1)?.date ?? ""}-${ascending.at(-1)?.kg ?? ""}`}
          data={chartData}
          height={170}
          wideHeight={240}
          top={24}
          bottom={12}
          colorFor={() => "var(--accent)"}
          ariaLabel={`Gráfica del peso corporal. ${ascending.length} ${
            ascending.length === 1 ? "registro" : "registros"
          }. Usa las flechas para recorrer los puntos.`}
          emptyText="Aún no hay pesos registrados."
          tipMargin={60}
          renderTip={(i) => (
            <span className="tnum">
              <strong>{ascending[i].kg} kg</strong> · {formatDateEs(ascending[i].date)}
            </span>
          )}
        />
      </section>

      <section className={cardClass}>
        <p className="font-display m-0 text-[16px] font-bold">Registros</p>
        {descending.length === 0 ? (
          <p className="m-0 text-[12px] text-muted">Cada sesión guarda tu peso vigente ese día.</p>
        ) : (
          <ul aria-label="Registros de peso" className="m-0 flex list-none flex-col p-0">
            {descending.map((w) => (
              <WeightRow
                key={`${w.date}-${w.kg}`}
                entry={w}
                onEdit={(next) => onSave(editWeight(weights, w.date, next), "Peso actualizado")}
                onDelete={() => onSave(removeWeight(weights, w.date), "Peso eliminado")}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function AddForm({ onAdd }: { onAdd: (entry: BodyWeightEntry) => Promise<void> }) {
  const [kgInput, setKgInput] = useState("");
  const [date, setDate] = useState(() => todayISO());
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const kg = parseBodyWeightKg(kgInput);
    if (kg === null) return setError(invalidKgMessage);
    if (!date) return setError("Elige la fecha del peso.");
    setError(null);
    await onAdd({ date, kg });
    setKgInput("");
  };

  return (
    <form onSubmit={submit} noValidate className={cardClass}>
      <p className="font-display m-0 text-[16px] font-bold">Añadir peso</p>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="peso-kg" className="text-[12px] text-muted">
            Peso (kg)
          </label>
          <input
            id="peso-kg"
            inputMode="decimal"
            value={kgInput}
            onChange={(e) => setKgInput(e.target.value)}
            placeholder="72.5"
            className={`${fieldClass} tnum`}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="peso-fecha" className="text-[12px] text-muted">
            Fecha
          </label>
          <input
            id="peso-fecha"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${fieldClass} px-2`}
          />
        </div>
        <button type="submit" className="pressable hover-accent h-11 rounded-[10px] bg-accent px-4 font-bold text-bg">
          Añadir
        </button>
      </div>
      {error && (
        <p role="alert" className="m-0 text-[13px] text-negative">
          {error}
        </p>
      )}
      <p className="m-0 text-[12px] text-muted">Un peso por día: añadir en una fecha ya registrada lo reemplaza.</p>
    </form>
  );
}

function WeightRow({
  entry,
  onEdit,
  onDelete,
}: {
  entry: BodyWeightEntry;
  onEdit: (next: BodyWeightEntry) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [kgInput, setKgInput] = useState(String(entry.kg));
  const [date, setDate] = useState(entry.date);
  const [error, setError] = useState<string | null>(null);
  const label = formatDateEs(entry.date);
  const rowStyle = { borderBottomColor: "var(--divider-soft)" };

  const saveEdit = async () => {
    const kg = parseBodyWeightKg(kgInput);
    if (kg === null) return setError(invalidKgMessage);
    if (!date) return setError("Elige la fecha del peso.");
    setError(null);
    await onEdit({ date, kg });
    setEditing(false);
  };

  if (editing) {
    return (
      <li className="flex flex-col gap-2 border-b py-2" style={rowStyle}>
        <div className="grid grid-cols-2 gap-2">
          <input
            aria-label={`Fecha del peso del ${label}`}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${fieldClass} px-2`}
          />
          <input
            aria-label={`Peso en kg del ${label}`}
            inputMode="decimal"
            value={kgInput}
            onChange={(e) => setKgInput(e.target.value)}
            className={`${fieldClass} tnum`}
          />
        </div>
        {error && (
          <p role="alert" className="m-0 text-[13px] text-negative">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void saveEdit()}
            className="pressable hover-accent h-11 flex-1 rounded-[10px] bg-accent font-bold text-bg"
          >
            Guardar
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="pressable hover-border h-11 flex-1 rounded-[10px] border border-border font-semibold text-text"
          >
            Cancelar
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex min-h-11 items-center justify-between gap-2 border-b text-[13px]" style={rowStyle}>
      <span className="text-muted">{label}</span>
      <span className="flex items-center gap-1">
        <span className="tnum mr-2 font-semibold">{entry.kg} kg</span>
        <button
          type="button"
          aria-label={`Editar el peso del ${label}`}
          onClick={() => setEditing(true)}
          className="pressable hover-border h-11 rounded-[10px] px-3 text-text"
        >
          Editar
        </button>
        <button
          type="button"
          aria-label={`Eliminar el peso del ${label}`}
          onClick={() => void onDelete()}
          className="pressable h-11 rounded-[10px] px-3 text-negative"
        >
          Eliminar
        </button>
      </span>
    </li>
  );
}
