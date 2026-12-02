import { describe, expect, it } from "vitest";
import { buildChart, nearestPointIndex } from "./chart";

describe("buildChart", () => {
  it("returns an empty model without data", () => {
    expect(buildChart([], 336, 170, 46, 12).points).toEqual([]);
  });

  it("centers a single point and builds 3 ticks", () => {
    const m = buildChart([{ value: 100, group: "a" }], 336, 170, 46, 12);
    expect(m.points[0].x).toBe(188);
    expect(m.ticks).toHaveLength(3);
    expect(m.ticks[0].label).toBeGreaterThan(m.ticks[2].label);
  });

  it("spreads points left to right and maps higher values higher", () => {
    const m = buildChart(
      [
        { value: 100, group: "a" },
        { value: 120, group: "a" },
        { value: 110, group: "a" },
      ],
      336,
      170,
      46,
      12,
    );
    expect(m.points[0].x).toBe(48);
    expect(m.points[2].x).toBe(322);
    expect(m.points[1].y).toBeLessThan(m.points[0].y);
    expect(m.segments).toHaveLength(1);
    expect(m.links).toHaveLength(0);
  });

  it("splits segments and adds dashed links when the group changes", () => {
    const m = buildChart(
      [
        { value: 200, group: "bronce" },
        { value: 210, group: "bronce" },
        { value: 160, group: "plata" },
        { value: 170, group: "plata" },
      ],
      336,
      170,
      46,
      12,
    );
    expect(m.segments.map((s) => s.group)).toEqual(["bronce", "plata"]);
    expect(m.links).toHaveLength(1);
    expect(m.links[0].x1).toBe(m.points[1].x);
    expect(m.links[0].x2).toBe(m.points[2].x);
  });

  it("never divides by zero when all values are equal", () => {
    const m = buildChart(
      [
        { value: 50, group: "a" },
        { value: 50, group: "a" },
      ],
      336,
      120,
      36,
      10,
    );
    expect(Number.isFinite(m.points[0].y)).toBe(true);
  });
});

describe("nearestPointIndex", () => {
  it("snaps to the closest x", () => {
    const pts = [{ x: 10 }, { x: 100 }, { x: 200 }];
    expect(nearestPointIndex(pts, 0)).toBe(0);
    expect(nearestPointIndex(pts, 60)).toBe(1);
    expect(nearestPointIndex(pts, 400)).toBe(2);
    expect(nearestPointIndex([], 5)).toBe(-1);
  });
});
