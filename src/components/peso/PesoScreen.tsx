"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { LineChart } from "@/components/charts/LineChart";
import { PageHeader } from "@/components/shell/PageHeader";
import { DateField } from "@/components/ui/DateField";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { NarrowPage } from "@/components/ui/NarrowPage";
import { parseBodyWeightKg, sortWeightsAsc, sortWeightsDesc } from "@/domain/bodyWeight";
import { formatDate, formatNumber } from "@/domain/dates";
import { MAX_BODY_WEIGHT_KG, MIN_BODY_WEIGHT_KG } from "@/domain/limits";
import type { BodyWeightEntry, Profile } from "@/domain/types";
import { useAppData } from "@/hooks/useAppData";
import { useI18n } from "@/hooks/useLocale";
import { useToday } from "@/hooks/useToday";

const fieldClass =
  "h-11 w-full min-w-0 rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text font-[inherit]";
const cardClass = "flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4";

export function PesoScreen() {
  const { t } = useI18n();
  const { store, ready, data } = useAppData();
  const profile = data.profile;

  const run = async (change: Promise<void>, message: string) => {
    try {
      await change;
      toast.success(message);
    } catch {
      toast.error(t.peso.saveFailed);
    }
  };

  return (
    <NarrowPage>
      <PageHeader title={t.peso.title} />
      {!ready ? (
        <LoadingBlock />
      ) : !profile ? (
        <section className={cardClass}>
          <p className="m-0 text-[14px] text-muted">
            {t.peso.needProfile}
          </p>
          <Link href="/perfil" className="link-accent inline-flex min-h-11 items-center font-semibold">
            {t.peso.goProfile}
          </Link>
        </section>
      ) : (
        <WeightSection
          profile={profile}
          onSave={(entry, message, replacesDate) => run(store.saveWeight(entry, replacesDate), message)}
          onDelete={(date) => run(store.deleteWeight(date), t.peso.deleted)}
        />
      )}
    </NarrowPage>
  );
}

function WeightSection({
  profile,
  onSave,
  onDelete,
}: {
  profile: Profile;
  onSave: (entry: BodyWeightEntry, message: string, replacesDate?: string) => Promise<void>;
  onDelete: (date: string) => Promise<void>;
}) {
  const { t, locale } = useI18n();
  const weights = profile.bodyWeights;
  const ascending = useMemo(() => sortWeightsAsc(weights), [weights]);
  const descending = useMemo(() => sortWeightsDesc(weights), [weights]);
  const chartData = useMemo(() => ascending.map((w) => ({ value: w.kg, group: "kg" })), [ascending]);

  return (
    <>
      <AddForm
        onAdd={(entry) =>
          onSave(entry, weights.some((w) => w.date === entry.date) ? t.peso.updated : t.peso.saved)
        }
      />

      <section className={cardClass}>
        <p className="font-display m-0 text-[16px] font-bold">{t.peso.evolution}</p>
        <LineChart
          key={`${ascending.length}-${ascending.at(-1)?.date ?? ""}-${ascending.at(-1)?.kg ?? ""}`}
          data={chartData}
          height={170}
          wideHeight={240}
          top={24}
          bottom={12}
          colorFor={() => "var(--accent)"}
          ariaLabel={t.peso.chartLabel(ascending.length)}
          emptyText={t.peso.chartEmpty}
          tipMargin={60}
          renderTip={(i) => (
            <span className="tnum">
              <strong>{formatNumber(ascending[i].kg, locale)} kg</strong> · {formatDate(ascending[i].date, locale)}
            </span>
          )}
        />
      </section>

      <section className={cardClass}>
        <p className="font-display m-0 text-[16px] font-bold">{t.peso.records}</p>
        {descending.length === 0 ? (
          <p className="m-0 text-[12px] text-muted">{t.peso.recordsEmpty}</p>
        ) : (
          <ul aria-label={t.peso.recordsLabel} className="m-0 flex list-none flex-col p-0">
            {descending.map((w) => (
              <WeightRow
                key={`${w.date}-${w.kg}`}
                entry={w}
                onEdit={(next) => onSave(next, t.peso.updated, w.date)}
                onDelete={() => onDelete(w.date)}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function AddForm({ onAdd }: { onAdd: (entry: BodyWeightEntry) => Promise<void> }) {
  const { t } = useI18n();
  const [kgInput, setKgInput] = useState("");
  const today = useToday();
  // Null until the user picks a day, so an app left open moves on to the new day.
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const date = pickedDate ?? today;
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const kg = parseBodyWeightKg(kgInput);
    if (kg === null) return setError(t.peso.invalidKg(MIN_BODY_WEIGHT_KG, MAX_BODY_WEIGHT_KG));
    if (!date) return setError(t.peso.pickDate);
    setError(null);
    await onAdd({ date, kg });
    setKgInput("");
    setPickedDate(null);
  };

  return (
    <form onSubmit={submit} noValidate className={cardClass}>
      <p className="font-display m-0 text-[16px] font-bold">{t.peso.addTitle}</p>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="peso-kg" className="text-[12px] text-muted">
            {t.peso.weightKg}
          </label>
          <input
            id="peso-kg"
            inputMode="decimal"
            value={kgInput}
            onChange={(e) => setKgInput(e.target.value)}
            placeholder={t.peso.placeholder}
            className={`${fieldClass} tnum`}
          />
        </div>
        <DateField id="peso-fecha" label={t.peso.date} value={date} onChange={setPickedDate} className="px-2" />
        <button type="submit" className="pressable hover-accent h-11 rounded-[10px] bg-accent px-4 font-bold text-bg">
          {t.peso.add}
        </button>
      </div>
      {error && (
        <p role="alert" className="m-0 text-[13px] text-negative">
          {error}
        </p>
      )}
      <p className="m-0 text-[12px] text-muted">{t.peso.onePerDay}</p>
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
  const { t, locale } = useI18n();
  const [editing, setEditing] = useState(false);
  const [kgInput, setKgInput] = useState(String(entry.kg));
  const [date, setDate] = useState(entry.date);
  const [error, setError] = useState<string | null>(null);
  const label = formatDate(entry.date, locale);
  const rowStyle = { borderBottomColor: "var(--divider-soft)" };

  const saveEdit = async () => {
    const kg = parseBodyWeightKg(kgInput);
    if (kg === null) return setError(t.peso.invalidKg(MIN_BODY_WEIGHT_KG, MAX_BODY_WEIGHT_KG));
    if (!date) return setError(t.peso.pickDate);
    setError(null);
    await onEdit({ date, kg });
    setEditing(false);
  };

  if (editing) {
    return (
      <li className="flex flex-col gap-2 border-b py-2" style={rowStyle}>
        <div className="grid grid-cols-2 gap-2">
          <DateField
            id={`peso-fecha-${entry.date}`}
            ariaLabel={t.peso.dateOf(label)}
            value={date}
            onChange={setDate}
            className="px-2"
          />
          <input
            aria-label={t.peso.kgOf(label)}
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
            {t.peso.save}
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="pressable hover-border h-11 flex-1 rounded-[10px] border border-border font-semibold text-text"
          >
            {t.peso.cancel}
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex min-h-11 items-center justify-between gap-2 border-b text-[13px]" style={rowStyle}>
      <span className="text-muted">{label}</span>
      <span className="flex items-center gap-1">
        <span className="tnum mr-2 font-semibold">{formatNumber(entry.kg, locale)} kg</span>
        <button
          type="button"
          aria-label={t.peso.editOf(label)}
          onClick={() => setEditing(true)}
          className="pressable hover-border h-11 rounded-[10px] px-3 text-text"
        >
          {t.peso.edit}
        </button>
        <button
          type="button"
          aria-label={t.peso.deleteOf(label)}
          onClick={() => void onDelete()}
          className="pressable h-11 rounded-[10px] px-3 text-negative"
        >
          {t.peso.delete}
        </button>
      </span>
    </li>
  );
}
