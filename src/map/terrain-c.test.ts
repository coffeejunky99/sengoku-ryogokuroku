import { describe, expect, it } from "vitest";

import terrainBJson from "./data/tile-map-b.v1.json";
import terrainCJson from "./data/tile-map-c.v1.json";
import { TOKAI_CANDIDATES, TOKAI_TERRAIN_EXTENSION } from "./expansion-tokai";
import type { TerrainBData } from "./terrain-b";
import { shiftToC, validateTerrainC, type TerrainCData } from "./terrain-c";

const b = terrainBJson as unknown as TerrainBData;
const c = terrainCJson as unknown as TerrainCData;

describe("terrain C Tokai extension (MAP-113)", () => {
  it("is 157x152, west 40 / south 24, same tile scale as B", () => {
    expect(c.columns).toBe(157);
    expect(c.rows).toBe(152);
    expect(c.padWest).toBe(40);
    expect(c.padSouth).toBe(24);
    expect(c.projection.lon0).toBeCloseTo(TOKAI_TERRAIN_EXTENSION.lon0, 9);
    expect(c.projection.lat0).toBeCloseTo(TOKAI_TERRAIN_EXTENSION.lat0, 9);
    expect((c.projection.lon1 - c.projection.lon0) / c.columns).toBeCloseTo(0.028125, 9);
    expect(shiftToC(c, { x: 0, y: 0 })).toEqual({ x: 40, y: 0 });
  });

  it("passes every static acceptance check (B embed, census, manifests)", () => {
    expect(validateTerrainC(c, b)).toEqual([]);
  });

  it("generated only the 8,888 new tiles, with the recorded census", () => {
    const total = Object.values(c.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(8888);
    expect(c.paddingCounts).toEqual({ ".": 1606, F: 1551, L: 26, M: 947, R: 332, S: 4426 });
    expect(c.water.riverTilesApplied).toBe(332);
    expect(c.water.lakeTilesApplied).toBe(26);
  });

  it("places all six Tokai candidates on land (Gifu forest, rest plain)", () => {
    expect(c.candidateTileCodes).toEqual({
      "駿府城": ".", "掛川城": ".", "浜松城": ".",
      "岡崎城": ".", "犬山城": ".", "岐阜城": "F",
    });
    for (const cand of TOKAI_CANDIDATES) {
      expect(c.terrainRows[cand.tile.y]?.[cand.tile.x], cand.name)
        .toBe(c.candidateTileCodes[cand.name]);
    }
  });
});
