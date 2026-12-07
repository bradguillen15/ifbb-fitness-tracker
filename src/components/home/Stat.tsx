export function Stat({
  label,
  value,
  toneClass = "",
}: {
  label: string;
  value: string;
  toneClass?: string;
}) {
  return (
    <div className="rounded-[10px] bg-bg p-2.5">
      <p className="m-0 text-[11px] text-muted">{label}</p>
      <p className={`tnum mt-0.5 mb-0 text-[18px] font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}
