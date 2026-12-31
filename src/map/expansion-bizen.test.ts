import { describe, expect, it } from "vitest";

import {
  BIZEN_CANDIDATES,
  BIZEN_ROADS,
  BIZEN_TERRAIN_EXTENSION,
  checkBizenPlan,
} from "./expansion-bizen";

describe("Bizen/Mimasaka/Tajima next-region candidates (MAP-124)", () => {
  it("has 5-10 candidates, all with sources and no guessed kamon", () => {
    expect(BIZEN_CANDIDATES.length).toBeGreaterThanOrEqual(5);
    expect(BIZEN_CANDIDATES.length).toBeLessThanOrEqual(10);
    for (const c of BIZEN_CANDIDATES) {
      expect(c.sources.length).toBeGreaterThan(0);
      expect(c.kamon).toBeNull();
    }
  });

  it("excludes era-unsuitable and too-close castles", () => {
    const names = BIZEN_CANDIDATES.map((c) => c.name);
    for (const excluded of ["八木城", "龍野城", "出石城", "有子山城"]) {
      expect(names).not.toContain(excluded);
    }
  });

  it("marks Kakuzan borderline (abandoned after the Onin War)", () => {
    const kakuzan = BIZEN_CANDIDATES.find((c) => c.name === "鶴山城");
    expect(kakuzan?.eraVerdict).toBe("borderline");
  });

  it("tiles match straight projection into the extended grid", () => {
    const ext = BIZEN_TERRAIN_EXTENSION;
    const dx = (ext.lon1 - ext.lon0) / ext.columns;
    const dy = (ext.lat1 - ext.lat0) / ext.rows;
    expect(dx).toBeCloseTo(0.028125, 9);
    expect(dy).toBeCloseTo((37.87413793103448 - 34.95) / 128, 9);
    for (const c of BIZEN_CANDIDATES) {
      expect(c.tile.x).toBe(Math.floor((c.lon - ext.lon0) / dx));
      expect(c.tile.y).toBe(Math.floor((ext.lat1 - c.lat) / dy));
    }
  });

  it("plan is structurally sound and connected to existing anchors", () => {
    expect(checkBizenPlan()).toEqual({
      duplicateTiles: [],
      tooClosePairs: [],
      edgeViolations: [],
      disconnected: [],
    });
  });

  it("distinguishes historical corridors from prototype roads", () => {
    expect(BIZEN_ROADS.some((r) => r.kind === "historical-corridor")).toBe(true);
    for (const r of BIZEN_ROADS.filter((x) => x.kind === "prototype")) {
      expect(r.note).toContain("史実街道とは主張しない");
    }
  });
});
