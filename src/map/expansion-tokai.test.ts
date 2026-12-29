import { describe, expect, it } from "vitest";

import {
  TOKAI_CANDIDATES,
  TOKAI_ROADS,
  TOKAI_TERRAIN_EXTENSION,
  checkTokaiPlan,
} from "./expansion-tokai";

describe("Tokai next-region candidates (MAP-112)", () => {
  it("has 5-10 candidates, all with sources and no guessed kamon", () => {
    expect(TOKAI_CANDIDATES.length).toBeGreaterThanOrEqual(5);
    expect(TOKAI_CANDIDATES.length).toBeLessThanOrEqual(10);
    for (const c of TOKAI_CANDIDATES) {
      expect(c.sources.length).toBeGreaterThan(0);
      expect(c.kamon).toBeNull();
    }
  });

  it("excludes era-unsuitable Takashima/Kofu and flags Sunpu", () => {
    const names = TOKAI_CANDIDATES.map((c) => c.name);
    expect(names).not.toContain("高島城");
    expect(names).not.toContain("甲府城");
    expect(TOKAI_CANDIDATES.find((c) => c.name === "駿府城")?.eraVerdict).toBe(
      "needs-judgment",
    );
  });

  it("tiles match straight projection into the extended grid", () => {
    const ext = TOKAI_TERRAIN_EXTENSION;
    const dx = (ext.lon1 - ext.lon0) / ext.columns;
    const dy = (ext.lat1 - ext.lat0) / ext.rows;
    // Same tile scale as terrain B.
    expect(dx).toBeCloseTo(0.028125, 9);
    expect(dy).toBeCloseTo((37.87413793103448 - 34.95) / 128, 9);
    for (const c of TOKAI_CANDIDATES) {
      expect(c.tile.x).toBe(Math.floor((c.lon - ext.lon0) / dx));
      expect(c.tile.y).toBe(Math.floor((ext.lat1 - c.lat) / dy));
    }
  });

  it("plan is structurally sound and connected to existing anchors", () => {
    expect(checkTokaiPlan()).toEqual({
      duplicateTiles: [],
      tooClosePairs: [],
      edgeViolations: [],
      disconnected: [],
    });
  });

  it("distinguishes historical corridors from prototype roads", () => {
    expect(TOKAI_ROADS.some((r) => r.kind === "historical-corridor")).toBe(true);
    for (const r of TOKAI_ROADS.filter((x) => x.kind === "prototype")) {
      expect(r.note).toContain("史実街道とは主張しない");
    }
  });
});
