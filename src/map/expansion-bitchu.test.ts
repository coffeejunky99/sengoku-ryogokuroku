import { describe, expect, it } from "vitest";

import {
  BITCHU_CANDIDATES,
  BITCHU_ROADS,
  BITCHU_TERRAIN_EXTENSION,
  checkBitchuPlan,
} from "./expansion-bitchu";

describe("Bitchu/Bingo/Inaba next-region candidates (MAP-127)", () => {
  it("has 5-10 candidates, all with sources and no guessed kamon", () => {
    expect(BITCHU_CANDIDATES.length).toBeGreaterThanOrEqual(5);
    expect(BITCHU_CANDIDATES.length).toBeLessThanOrEqual(10);
    for (const c of BITCHU_CANDIDATES) {
      expect(c.sources.length).toBeGreaterThan(0);
      expect(c.kamon).toBeNull();
    }
  });

  it("excludes era-unsuitable and too-close castles", () => {
    const names = BITCHU_CANDIDATES.map((c) => c.name);
    for (const excluded of ["布勢天神山城", "福山城", "広島城"]) {
      expect(names).not.toContain(excluded);
    }
  });

  it("marks Mihara borderline (1567 vs 1576 construction theories)", () => {
    const mihara = BITCHU_CANDIDATES.find((c) => c.name === "三原城");
    expect(mihara?.eraVerdict).toBe("borderline");
  });

  it("tiles match straight projection into the extended grid", () => {
    const ext = BITCHU_TERRAIN_EXTENSION;
    const dx = (ext.lon1 - ext.lon0) / ext.columns;
    const dy = (ext.lat1 - ext.lat0) / ext.rows;
    expect(dx).toBeCloseTo(0.028125, 9);
    expect(dy).toBeCloseTo((37.87413793103448 - 34.95) / 128, 9);
    for (const c of BITCHU_CANDIDATES) {
      expect(c.tile.x).toBe(Math.floor((c.lon - ext.lon0) / dx));
      expect(c.tile.y).toBe(Math.floor((ext.lat1 - c.lat) / dy));
    }
  });

  it("plan is structurally sound and connected to existing anchors", () => {
    expect(checkBitchuPlan()).toEqual({
      duplicateTiles: [],
      tooClosePairs: [],
      edgeViolations: [],
      disconnected: [],
    });
  });

  it("distinguishes historical corridors from prototype roads", () => {
    expect(BITCHU_ROADS.some((r) => r.kind === "historical-corridor")).toBe(true);
    for (const r of BITCHU_ROADS.filter((x) => x.kind === "prototype")) {
      expect(r.note).toContain("史実街道とは主張しない");
    }
  });
});
