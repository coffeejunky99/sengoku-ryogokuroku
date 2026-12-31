import { describe, expect, it } from "vitest";

import {
  KYUSHU_NORTH_CANDIDATES,
  KYUSHU_NORTH_ROADS,
  KYUSHU_NORTH_TERRAIN_EXTENSION,
  checkKyushuNorthPlan,
} from "./expansion-kyushu-north";

describe("Northern Kyushu (Buzen/Chikuzen) next-region candidates (MAP-137)", () => {
  it("has 5-10 candidates, all with sources and no guessed kamon", () => {
    expect(KYUSHU_NORTH_CANDIDATES.length).toBeGreaterThanOrEqual(5);
    expect(KYUSHU_NORTH_CANDIDATES.length).toBeLessThanOrEqual(10);
    for (const c of KYUSHU_NORTH_CANDIDATES) {
      expect(c.sources.length).toBeGreaterThan(0);
      expect(c.kamon).toBeNull();
    }
  });

  it("excludes era-unsuitable and too-close castles", () => {
    const names = KYUSHU_NORTH_CANDIDATES.map((c) => c.name);
    for (const excluded of ["中津城", "名島城", "福岡城", "香春岳城", "岩屋城", "小倉城"]) {
      expect(names).not.toContain(excluded);
    }
  });

  it("tiles match straight projection into the extended grid", () => {
    const ext = KYUSHU_NORTH_TERRAIN_EXTENSION;
    const dx = (ext.lon1 - ext.lon0) / ext.columns;
    const dy = (ext.lat1 - ext.lat0) / ext.rows;
    expect(dx).toBeCloseTo(0.028125, 9);
    expect(dy).toBeCloseTo((37.87413793103448 - 34.95) / 128, 9);
    for (const c of KYUSHU_NORTH_CANDIDATES) {
      expect(c.tile.x).toBe(Math.floor((c.lon - ext.lon0) / dx));
      expect(c.tile.y).toBe(Math.floor((ext.lat1 - c.lat) / dy));
    }
  });

  it("plan is structurally sound and connected to existing anchors", () => {
    expect(checkKyushuNorthPlan()).toEqual({
      duplicateTiles: [],
      tooClosePairs: [],
      edgeViolations: [],
      disconnected: [],
    });
  });

  it("all roads are prototype connections, not claimed historical roads", () => {
    for (const r of KYUSHU_NORTH_ROADS) {
      expect(r.kind).toBe("prototype");
      expect(r.note).toContain("史実街道とは主張しない");
    }
  });
});
