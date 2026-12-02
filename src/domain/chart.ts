/** Pure chart layout math, ported from the approved design (docs/design/Main.dc.html). */

export const CHART_LEFT = 40;

export interface ChartInputPoint {
  value: number;
  /** Consecutive points sharing a group form one polyline segment. */
  group: string;
}

export interface ChartTick {
  y: number;
  /** Baseline y for the tick label. */
  textY: number;
  label: number;
}

export interface ChartPoint {
  x: number;
  y: number;
  value: number;
  group: string;
}

export interface ChartSegment {
  group: string;
  points: string;
}

export interface ChartLink {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ChartModel {
  points: ChartPoint[];
  ticks: ChartTick[];
  segments: ChartSegment[];
  links: ChartLink[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function buildChart(
  input: readonly ChartInputPoint[],
  width: number,
  height: number,
  top: number,
  bottom: number,
): ChartModel {
  const n = input.length;
  if (n === 0) return { points: [], ticks: [], segments: [], links: [] };

  const values = input.map((p) => p.value);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  const pad = Math.max(3, Math.ceil((hi - lo) * 0.15));
  lo = Math.max(0, Math.floor(lo - pad));
  hi = Math.ceil(hi + pad);

  const yOf = (v: number) => top + ((hi - v) / (hi - lo)) * (height - top - bottom);

  const points: ChartPoint[] = input.map((p, i) => {
    const x =
      n <= 1
        ? (CHART_LEFT + width) / 2
        : CHART_LEFT + 8 + (i * (width - CHART_LEFT - 22)) / (n - 1);
    return { x: round1(x), y: round1(yOf(p.value)), value: p.value, group: p.group };
  });

  const mid = Math.round((hi + lo) / 2);
  const ticks = [hi, mid, lo].map((v) => {
    const y = Math.round(yOf(v));
    return { y, textY: y + 4, label: v };
  });

  const segments: ChartSegment[] = [];
  const links: ChartLink[] = [];
  points.forEach((p, k) => {
    if (k === 0 || points[k - 1].group !== p.group) {
      if (k > 0) {
        const prev = points[k - 1];
        links.push({ x1: prev.x, y1: prev.y, x2: p.x, y2: p.y });
      }
      segments.push({ group: p.group, points: "" });
    }
    const seg = segments[segments.length - 1];
    seg.points += `${seg.points ? " " : ""}${p.x},${p.y}`;
  });

  return { points, ticks, segments, links };
}

/** Index of the point whose x is closest to `x` (pointer scrubbing snaps across the whole width). */
export function nearestPointIndex(points: readonly { x: number }[], x: number): number {
  let best = -1;
  let bestDist = Infinity;
  points.forEach((p, i) => {
    const d = Math.abs(p.x - x);
    if (d < bestDist) {
      best = i;
      bestDist = d;
    }
  });
  return best;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
