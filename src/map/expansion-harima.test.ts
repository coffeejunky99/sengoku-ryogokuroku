import { describe, expect, it } from "vitest";

import {
  HARIMA_CANDIDATES,
  HARIMA_ROADS,
  HARIMA_TERRAIN_EXTENSION,
  checkHarimaPlan,
} from "./expansion-harima";

describe("Settsu/Harima/Tamba/Izumi next-region candidates (MAP-121)", () => {
  it("has 5-10 candidates, all with sources and no guessed kamon", () => {
    expect(HARIMA_CANDIDATES.length).toBeGreaterThanOrEqual(5);
    expect(HARIMA_CANDIDATES.length).toBeLessThanOrEqual(10);
    for (const c of HARIMA_CANDIDATES) {
      expect(c.sources.length).toBeGreaterThan(0);
      expect(c.kamon).toBeNull();
    }
  });

  it("excludes era-unsuitable and too-close castles", () => {
    const names = HARIMA_CANDIDATES.map((c) => c.name);
    for (const excluded of [
      "龍野城",
      "御着城",
      "置塩城",
      "芥川山城",
      "尼崎城",
      "明石城",
      "篠山城",
      "赤穂城",
    ]) {
      expect(names).not.toContain(excluded);
    }
  });

  it("marks Hanakuma borderline (construction dated 1567/1568/1574)", () => {
    const hanakuma = HARIMA_CANDIDATES.find((c) => c.name === "花隈城");
    expect(hanakuma?.eraVerdict).toBe("borderline");
  });

  it("tiles match straight projection into the extended grid", () => {
    const ext = HARIMA_TERRAIN_EXTENSION;
    const dx = (ext.lon1 - ext.lon0) / ext.columns;
    const dy = (ext.lat1 - ext.lat0) / ext.rows;
    expect(dx).toBeCloseTo(0.028125, 9);
    expect(dy).toBeCloseTo((37.87413793103448 - 34.95) / 128, 9);
    for (const c of HARIMA_CANDIDATES) {
      expect(c.tile.x).toBe(Math.floor((c.lon - ext.lon0) / dx));
      expect(c.tile.y).toBe(Math.floor((ext.lat1 - c.lat) / dy));
    }
  });

  it("plan is structurally sound and connected to existing anchors", () => {
    expect(checkHarimaPlan()).toEqual({
      duplicateTiles: [],
      tooClosePairs: [],
      edgeViolations: [],
      disconnected: [],
    });
  });

  it("distinguishes historical corridors from prototype roads", () => {
    expect(HARIMA_ROADS.some((r) => r.kind === "historical-corridor")).toBe(true);
    for (const r of HARIMA_ROADS.filter((x) => x.kind === "prototype")) {
      expect(r.note).toContain("史実街道とは主張しない");
    }
  });
});
