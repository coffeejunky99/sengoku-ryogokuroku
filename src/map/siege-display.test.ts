import { describe, expect, it } from "vitest";

import tileMapJson from "./data/tile-map.v3.json";
import {
  approachAngle,
  battleMarkerPositions,
  siegePulseScale,
  siegeRingSegments,
  SIEGE_RING_RADIUS,
  strengthSegments,
} from "./siege-display";
import { SELECTION_RING_RADIUS, type TileMapData } from "./tile-map";

const data = tileMapJson as unknown as TileMapData;

describe("siegeRingSegments", () => {
  it("draws nothing at zero encirclement and a full dashed ring at one", () => {
    for (const castle of data.castles) {
      expect(siegeRingSegments(castle, 0)).toEqual([]);
      const full = siegeRingSegments(castle, 1);
      expect(full.length).toBeGreaterThan(8);
      const covered = full.reduce((sum, s) => sum + (s.endAngle - s.startAngle), 0);
      // Dashes cover most of the circle but leave visible gaps.
      expect(covered).toBeGreaterThan(Math.PI * 1.2);
      expect(covered).toBeLessThan(Math.PI * 2);
    }
  });

  it("keeps every segment on the ring radius, outside the selection ring", () => {
    expect(SIEGE_RING_RADIUS).toBeGreaterThan(SELECTION_RING_RADIUS);
    for (const castle of data.castles) {
      for (const seg of siegeRingSegments(castle, 0.75, 0.3)) {
        for (const p of [seg.start, seg.end]) {
          const dist = Math.hypot(p.x - castle.position.x, p.y - castle.position.y);
          expect(dist).toBeCloseTo(SIEGE_RING_RADIUS, 6);
        }
        expect(seg.endAngle).toBeGreaterThan(seg.startAngle);
      }
    }
  });

  it("grows symmetrically from the approach side and clamps fractions", () => {
    const castle = data.castles.find((c) => c.id === "castle_kaizu") ?? data.castles[0];
    expect(castle).toBeDefined();
    if (!castle) return;
    const approach = 0; // attacker due east
    const half = siegeRingSegments(castle, 0.5, approach);
    expect(half.length).toBeGreaterThan(0);
    expect(half[0]?.startAngle).toBeCloseTo(-Math.PI / 2, 6);
    expect(half[half.length - 1]?.endAngle).toBeLessThanOrEqual(Math.PI / 2 + 1e-9);
    expect(siegeRingSegments(castle, 2, approach)).toEqual(
      siegeRingSegments(castle, 1, approach),
    );
    expect(siegeRingSegments(castle, Number.NaN)).toEqual([]);
  });
});

describe("approachAngle and battleMarkerPositions", () => {
  it("points from the castle toward the approach point", () => {
    const castle = { position: { x: 100, y: 100 } };
    expect(approachAngle(castle, { x: 200, y: 100 })).toBeCloseTo(0, 9);
    expect(approachAngle(castle, { x: 100, y: 0 })).toBeCloseTo(-Math.PI / 2, 9);
    expect(approachAngle(castle, { x: 100, y: 100 })).toBeNull();
  });

  it("places the attacker marker outside the ring, defender on the castle", () => {
    for (const castle of data.castles) {
      const { attacker, defender } = battleMarkerPositions(castle, 0.7);
      expect(defender).toEqual(castle.position);
      const dist = Math.hypot(attacker.x - castle.position.x, attacker.y - castle.position.y);
      expect(dist).toBeGreaterThan(SIEGE_RING_RADIUS);
    }
    const north = battleMarkerPositions({ position: { x: 0, y: 0 } }, null);
    expect(north.attacker.x).toBeCloseTo(0, 9);
    expect(north.attacker.y).toBeLessThan(0);
  });
});

describe("strengthSegments", () => {
  it("splits proportionally and always sums to the total", () => {
    expect(strengthSegments(50, 50)).toEqual({ attacker: 5, defender: 5 });
    expect(strengthSegments(80, 20)).toEqual({ attacker: 8, defender: 2 });
    for (const [a, d] of [[1, 99], [99, 1], [3, 7], [1000, 1]] as const) {
      const s = strengthSegments(a, d);
      expect(s.attacker + s.defender).toBe(10);
      expect(s.attacker).toBeGreaterThanOrEqual(1);
      expect(s.defender).toBeGreaterThanOrEqual(1);
    }
  });

  it("handles zero and invalid counts", () => {
    expect(strengthSegments(0, 0)).toEqual({ attacker: 5, defender: 5 });
    expect(strengthSegments(10, 0)).toEqual({ attacker: 10, defender: 0 });
    expect(strengthSegments(0, 10)).toEqual({ attacker: 0, defender: 10 });
    expect(strengthSegments(Number.NaN, -5)).toEqual({ attacker: 5, defender: 5 });
  });
});

describe("siegePulseScale", () => {
  it("is periodic and bounded", () => {
    expect(siegePulseScale(0)).toBeCloseTo(1, 9);
    expect(siegePulseScale(1)).toBeCloseTo(siegePulseScale(0), 9);
    expect(siegePulseScale(0.5)).toBeCloseTo(1.08, 9);
    for (let i = 0; i <= 20; i++) {
      const s = siegePulseScale(i / 20);
      expect(s).toBeGreaterThanOrEqual(1);
      expect(s).toBeLessThanOrEqual(1.08 + 1e-9);
    }
  });
});
