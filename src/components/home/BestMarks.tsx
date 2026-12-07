import { CATEGORY_COLORS, CATEGORY_IDS, CATEGORY_LABELS } from "@/domain/catalog";
import { formatDateEs } from "@/domain/dates";
import type { CategoryId } from "@/domain/types";

/** Desktop-only panel with the best total per category. */
export function BestMarks({
  totalByCategory,
  sessionCount,
  lastSessionDate,
}: {
  totalByCategory: Partial<Record<CategoryId, number>>;
  sessionCount: number;
  lastSessionDate: string;
}) {
  return (
      <section className="hidden flex-col gap-1 rounded-2xl border border-border bg-surface p-6 lg:flex">
        <h2 className="font-display m-0 mb-2 text-[18px] font-bold">Mejores marcas</h2>
        <p className="m-0 mb-2 text-[12px] text-muted">Mejor total en una sesión completa</p>
        {CATEGORY_IDS.map((id) => (
          <div
            key={id}
            className="flex min-h-12 items-center gap-2.5 border-b text-[14px]"
            style={{ borderBottomColor: "var(--divider-soft)" }}
          >
            <span className="size-2.5 rounded-full" style={{ background: CATEGORY_COLORS[id] }} />
            <span className="flex-1">{CATEGORY_LABELS[id]}</span>
            <span className="font-display tnum text-[20px] font-bold">
              {totalByCategory[id] ?? "-"}
            </span>
          </div>
        ))}
        <div className="flex min-h-12 items-center justify-between text-[14px]">
          <span className="text-muted">Sesiones registradas</span>
          <span className="tnum font-semibold">{sessionCount}</span>
        </div>
        <div className="flex min-h-12 items-center justify-between text-[14px]">
          <span className="text-muted">Última sesión</span>
          <span className="tnum font-semibold">{formatDateEs(lastSessionDate)}</span>
        </div>
      </section>
  );
}
