import { describe, expect, it } from "vitest";

import {
  HIZEN_CHIKUGO_CANDIDATES,
  HIZEN_CHIKUGO_ROADS,
  HIZEN_CHIKUGO_TERRAIN_EXTENSION,
  checkHizenChikugoPlan,
} from "./expansion-hizen-chikugo";

describe("Hizen/Chikugo next-region candidates (MAP-140)", () => {
  it("has 5-10 candidates, all with sources and no guessed kamon", () => {
    expect(HIZEN_CHIKUGO_CANDIDATES.length).toBeGreaterThanOrEqual(5);
    expect(HIZEN_CHIKUGO_CANDIDATES.length).toBeLessThanOrEqual(10);
    for (const c of HIZEN_CHIKUGO_CANDIDATES) {
      expect(c.sources.length).toBeGreaterThan(0);
      expect(c.kamon).toBeNull();
    }
  });

  it("excludes era-unsuitable and too-close castles", () => {
    const names = HIZEN_CHIKUGO_CANDIDATES.map((c) => c.name);
    for (const excluded of ["唐津城", "佐賀城", "平戸城", "玖島城", "島原城", "村中城", "塚崎城", "岸岳城"]) {
      expect(names).not.toContain(excluded);
    }
  });

  it("tiles match straight projection into the extended grid", () => {
    const ext = HIZEN_CHIKUGO_TERRAIN_EXTENSION;
    const dx = (ext.lon1 - ext.lon0) / ext.columns;
    const dy = (ext.lat1 - ext.lat0) / ext.rows;
    expect(dx).toBeCloseTo(0.028125, 9);
    expect(dy).toBeCloseTo((37.87413793103448 - 34.95) / 128, 9);
    for (const c of HIZEN_CHIKUGO_CANDIDATES) {
      expect(c.tile.x).toBe(Math.floor((c.lon - ext.lon0) / dx));
      expect(c.tile.y).toBe(Math.floor((ext.lat1 - c.lat) / dy));
    }
  });

  it("plan is structurally sound and connected to existing anchors", () => {
    expect(checkHizenChikugoPlan()).toEqual({
      duplicateTiles: [],
      tooClosePairs: [],
      edgeViolations: [],
      disconnected: [],
    });
  });

  it("all roads are prototype connections, not claimed historical roads", () => {
    for (const r of HIZEN_CHIKUGO_ROADS) {
      expect(r.kind).toBe("prototype");
      expect(r.note).toContain("史実街道とは主張しない");
    }
  });
});
