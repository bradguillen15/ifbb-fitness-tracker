"use client";

import { useRef, useState } from "react";
import { clamp, nearestPointIndex, type ChartModel } from "@/domain/chart";

interface LineChartProps {
  model: ChartModel;
  width: number;
  height: number;
  /** Maps a segment/point group to its stroke color. */
  colorFor: (group: string) => string;
  ariaLabel: string;
  emptyText: string;
  /** Tooltip body for the point at `index`. */
  renderTip: (index: number) => React.ReactNode;
  /** Horizontal limits (in chart units) that keep the tooltip inside the card. */
  tipLimits: [min: number, max: number];
}

interface TipState {
  active: number | null;
  /** Last shown point, kept while the tooltip fades out. */
  display: number | null;
  /** True while scrubbing between points: no fade between them. */
  instant: boolean;
}

/**
 * Hand-written SVG line chart. Pointer scrubbing snaps to the nearest point
 * across the whole chart width. No line-draw animation (design review #5).
 * Mount it with a `key` that changes with its data so tooltip state resets.
 */
export function LineChart({
  model,
  width,
  height,
  colorFor,
  ariaLabel,
  emptyText,
  renderTip,
  tipLimits,
}: LineChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [tip, setTip] = useState<TipState>({ active: null, display: null, instant: false });
  const { points } = model;
  const lastIndex = points.length - 1;

  const show = (index: number) =>
    setTip((prev) => ({ active: index, display: index, instant: prev.active !== null }));
  const hide = () => setTip((prev) => ({ ...prev, active: null, instant: false }));

  const pointFromEvent = (event: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg || points.length === 0) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return;
    const x = ((event.clientX - rect.left) / rect.width) * width;
    show(nearestPointIndex(points, x));
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (points.length === 0) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const current = tip.active ?? (event.key === "ArrowLeft" ? points.length : -1);
      show(clamp(current + (event.key === "ArrowLeft" ? -1 : 1), 0, lastIndex));
    } else if (event.key === "Escape") {
      hide();
    }
  };

  const displayIndex = tip.display !== null && tip.display <= lastIndex ? tip.display : null;
  const tipX = displayIndex !== null ? clamp(points[displayIndex].x, ...tipLimits) : 0;

  return (
    <div className="relative" style={{ aspectRatio: `${width} / ${height}` }}>
      <div
        className="chart-tip pointer-events-none absolute top-0 z-[2] whitespace-nowrap rounded-lg bg-text px-2.5 py-1.5 text-[12px] leading-snug text-bg"
        style={{ left: `${(tipX / width) * 100}%` }}
        data-visible={tip.active !== null && displayIndex !== null}
        data-instant={tip.instant}
        aria-hidden="true"
      >
        {displayIndex !== null && renderTip(displayIndex)}
      </div>

      {points.length === 0 && (
        <p
          className="absolute inset-x-0 m-0 text-center text-[13px] text-muted"
          style={{ top: "40%" }}
        >
          {emptyText}
        </p>
      )}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="block h-full w-full touch-pan-y select-none"
        role="img"
        aria-label={ariaLabel}
        tabIndex={points.length ? 0 : -1}
        onPointerMove={pointFromEvent}
        onPointerDown={pointFromEvent}
        onPointerLeave={(event) => event.pointerType !== "touch" && hide()}
        onBlur={hide}
        onKeyDown={onKeyDown}
      >
        {model.ticks.map((t) => (
          <g key={t.y}>
            <line x1={32} y1={t.y} x2={width} y2={t.y} stroke="var(--border)" />
            <text
              x={26}
              y={t.textY}
              textAnchor="end"
              fill="var(--text-muted)"
              fontSize={11}
              className="tnum"
              fontFamily="var(--font-inter), sans-serif"
            >
              {t.label}
            </text>
          </g>
        ))}
        {model.links.map((l, i) => (
          <line
            key={i}
            x1={l.x1}
            y1={l.y1}
            x2={l.x2}
            y2={l.y2}
            stroke="#4B515B"
            strokeWidth={2}
            strokeDasharray="4 4"
          />
        ))}
        {model.segments.map((s, i) => (
          <polyline
            key={i}
            points={s.points}
            fill="none"
            stroke={colorFor(s.group)}
            strokeWidth={3}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={(i === lastIndex ? 6 : 4) + (tip.active === i ? 1.5 : 0)}
            fill={colorFor(p.group)}
            stroke="var(--surface)"
            strokeWidth={2}
          />
        ))}
      </svg>
    </div>
  );
}
