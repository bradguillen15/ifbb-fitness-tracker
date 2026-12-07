"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { buildChart, clamp, nearestPointIndex, type ChartInputPoint } from "@/domain/chart";

/** Width used for the first render, before the container is measured (a phone column). */
const INITIAL_WIDTH = 336;
/** From this container width up the chart uses `wideHeight`. */
const WIDE_FROM = 480;

interface LineChartProps {
  data: readonly ChartInputPoint[];
  /** Chart height in px at phone widths. */
  height: number;
  /** Height in px once the container is wide (desktop cards). Defaults to `height`. */
  wideHeight?: number;
  /** Space above the highest tick and below the lowest point, in px (chart layout). */
  top: number;
  bottom: number;
  /** Maps a segment/point group to its stroke color. */
  colorFor: (group: string) => string;
  /** Draws the point at `index` as a medal instead of a dot. */
  isMedal?: (index: number) => boolean;
  ariaLabel: string;
  emptyText: string;
  /** Tooltip body for the point at `index`. */
  renderTip: (index: number) => React.ReactNode;
  /** Minimum distance (px) between the tooltip's center and either chart edge. */
  tipMargin: number;
}

interface TipState {
  active: number | null;
  /** Last shown point, kept while the tooltip fades out. */
  display: number | null;
  /** True while scrubbing between points: no fade between them. */
  instant: boolean;
}

/**
 * Hand-written SVG line chart sized to its container: it measures its own width and
 * lays the chart out in real pixels, so text and dots never stretch. Pointer scrubbing
 * snaps to the nearest point across the whole chart width. No line-draw animation
 * (design review #5). Mount it with a `key` that changes with its data so tooltip state resets.
 */
export function LineChart({
  data,
  height: baseHeight,
  wideHeight,
  top,
  bottom,
  colorFor,
  isMedal,
  ariaLabel,
  emptyText,
  renderTip,
  tipMargin,
}: LineChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(INITIAL_WIDTH);
  const [tip, setTip] = useState<TipState>({ active: null, display: null, instant: false });

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.round(el.clientWidth);
      if (next > 0) setWidth(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const height = width >= WIDE_FROM && wideHeight ? wideHeight : baseHeight;
  const model = useMemo(
    () => buildChart(data, width, height, top, bottom),
    [data, width, height, top, bottom],
  );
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
  const tipX = displayIndex !== null ? clamp(points[displayIndex].x, tipMargin, Math.max(tipMargin, width - tipMargin)) : 0;

  return (
    <div ref={wrapRef} className="relative w-full" style={{ height }}>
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
        className="block h-full w-full touch-pan-y select-none rounded-lg"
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
            stroke="var(--chart-guide)"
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
        {points.map((p, i) =>
          isMedal?.(i) ? (
            <Medal key={i} x={p.x} y={p.y} color={colorFor(p.group)} active={tip.active === i} />
          ) : (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={(i === lastIndex ? 6 : 4) + (tip.active === i ? 1.5 : 0)}
              fill={colorFor(p.group)}
              stroke="var(--surface)"
              strokeWidth={2}
            />
          ),
        )}
      </svg>
    </div>
  );
}

/** Medal marker: the disc is centered on the data point and the ribbon hangs above it. */
function Medal({ x, y, color, active }: { x: number; y: number; color: string; active: boolean }) {
  return (
    <g
      data-testid="chart-medal"
      transform={`translate(${x} ${y}) scale(${active ? 1.15 : 1})`}
      stroke="var(--surface)"
      strokeWidth={1.5}
      strokeLinejoin="round"
    >
      <path d="M-7 -18h5l4 11h-5z" fill="var(--text)" />
      <path d="M7 -18h-5l-4 11h5z" fill="var(--text)" />
      <circle r={8} fill={color} strokeWidth={2} />
      <path
        d="M0 -4.5L1.3 -1.8L4.3 -1.4L2.1 0.7L2.6 3.6L0 2.2L-2.6 3.6L-2.1 0.7L-4.3 -1.4L-1.3 -1.8Z"
        fill="var(--surface)"
        stroke="none"
      />
    </g>
  );
}
