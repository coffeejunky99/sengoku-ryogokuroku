import { describe, expect, it } from "vitest";

import {
  HIGO_BUNGO_CANDIDATES,
  HIGO_BUNGO_ROADS,
  HIGO_BUNGO_TERRAIN_EXTENSION,
  checkHigoBungoPlan,
} from "./expansion-higo-bungo";

describe("Higo/Bungo next-region candidates (MAP-144)", () => {
  it("has 5-10 candidates, all with sources and no guessed kamon", () => {
    expect(HIGO_BUNGO_CANDIDATES.length).toBeGreaterThanOrEqual(5);
    expect(HIGO_BUNGO_CANDIDATES.length).toBeLessThanOrEqual(10);
    for (const c of HIGO_BUNGO_CANDIDATES) {
      expect(c.sources.length).toBeGreaterThan(0);
      expect(c.kamon).toBeNull();
    }
  });

  it("uses medieval names, not the later Kumamoto/Uto castles", () => {
    const names = HIGO_BUNGO_CANDIDATES.map((c) => c.name);
    expect(names).toContain("隈本城");
    expect(names).toContain("宇土古城");
    expect(names).not.toContain("熊本城");
    expect(names).not.toContain("宇土城");
  });

  it("tiles match straight projection into the extended grid", () => {
    const ext = HIGO_BUNGO_TERRAIN_EXTENSION;
    const dx = (ext.lon1 - ext.lon0) / ext.columns;
    const dy = (ext.lat1 - ext.lat0) / ext.rows;
    expect(dx).toBeCloseTo(0.028125, 9);
    expect(dy).toBeCloseTo((37.87413793103448 - 34.95) / 128, 9);
    for (const c of HIGO_BUNGO_CANDIDATES) {
      expect(c.tile.x).toBe(Math.floor((c.lon - ext.lon0) / dx));
      expect(c.tile.y).toBe(Math.floor((ext.lat1 - c.lat) / dy));
    }
  });

  it("plan is structurally sound and connected to existing anchors", () => {
    expect(checkHigoBungoPlan()).toEqual({
      duplicateTiles: [],
      tooClosePairs: [],
      edgeViolations: [],
      disconnected: [],
    });
  });

  it("all roads are prototype connections, not claimed historical roads", () => {
    for (const r of HIGO_BUNGO_ROADS) {
      expect(r.kind).toBe("prototype");
      expect(r.note).toContain("史実街道とは主張しない");
    }
  });
});
