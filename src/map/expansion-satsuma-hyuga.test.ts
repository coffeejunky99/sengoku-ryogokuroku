import { describe, expect, it } from "vitest";

import {
  SATSUMA_HYUGA_CANDIDATES,
  SATSUMA_HYUGA_ROADS,
  SATSUMA_HYUGA_TERRAIN_EXTENSION,
  checkSatsumaHyugaPlan,
} from "./expansion-satsuma-hyuga";

describe("Satsuma/Hyuga/Osumi next-region candidates (MAP-148)", () => {
  it("has 5-10 candidates, all with sources and no guessed kamon", () => {
    expect(SATSUMA_HYUGA_CANDIDATES.length).toBeGreaterThanOrEqual(5);
    expect(SATSUMA_HYUGA_CANDIDATES.length).toBeLessThanOrEqual(10);
    for (const c of SATSUMA_HYUGA_CANDIDATES) {
      expect(c.sources.length).toBeGreaterThan(0);
      expect(c.kamon).toBeNull();
    }
  });

  it("uses the medieval Shimazu seat, not the later Kagoshima castle", () => {
    const names = SATSUMA_HYUGA_CANDIDATES.map((c) => c.name);
    expect(names).toContain("内城");
    expect(names).not.toContain("鹿児島城");
    expect(names).not.toContain("都於郡城");
  });

  it("tiles match straight projection into the extended grid", () => {
    const ext = SATSUMA_HYUGA_TERRAIN_EXTENSION;
    const dx = (ext.lon1 - ext.lon0) / ext.columns;
    const dy = (ext.lat1 - ext.lat0) / ext.rows;
    expect(dx).toBeCloseTo(0.028125, 9);
    expect(dy).toBeCloseTo((37.87413793103448 - 34.95) / 128, 9);
    for (const c of SATSUMA_HYUGA_CANDIDATES) {
      expect(c.tile.x).toBe(Math.floor((c.lon - ext.lon0) / dx));
      expect(c.tile.y).toBe(Math.floor((ext.lat1 - c.lat) / dy));
    }
  });

  it("plan is structurally sound and connected to existing anchors", () => {
    expect(checkSatsumaHyugaPlan()).toEqual({
      duplicateTiles: [],
      tooClosePairs: [],
      edgeViolations: [],
      disconnected: [],
    });
  });

  it("all roads are prototype connections, not claimed historical roads", () => {
    for (const r of SATSUMA_HYUGA_ROADS) {
      expect(r.kind).toBe("prototype");
      expect(r.note).toContain("史実街道とは主張しない");
    }
  });
});
