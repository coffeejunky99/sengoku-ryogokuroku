import { describe, expect, it } from "vitest";

import terrainEJson from "./data/tile-map-e.v1.json";
import terrainFJson from "./data/tile-map-f.v1.json";
import terrainGJson from "./data/tile-map-g.v1.json";
import { BIZEN_CANDIDATES, BIZEN_TERRAIN_EXTENSION } from "./expansion-bizen";
import { HARIMA_CANDIDATES, HARIMA_TERRAIN_EXTENSION } from "./expansion-harima";
import type { TerrainCData } from "./terrain-c";
import { shiftToF, validateTerrainF, type TerrainFData } from "./terrain-f";
import { shiftToG, validateTerrainG, type TerrainGData } from "./terrain-g";

const e = terrainEJson as unknown as TerrainCData;
const f = terrainFJson as unknown as TerrainFData;

describe("terrain F Harima extension (MAP-122)", () => {
  it("is 237x168, west 32, same tile scale as E", () => {
    expect(f.columns).toBe(237);
    expect(f.rows).toBe(168);
    expect(f.padWest).toBe(32);
    expect(f.padSouth).toBe(0);
    expect(f.projection.lon0).toBeCloseTo(HARIMA_TERRAIN_EXTENSION.lon0, 9);
    expect(f.projection.lat0).toBeCloseTo(HARIMA_TERRAIN_EXTENSION.lat0, 9);
    expect((f.projection.lon1 - f.projection.lon0) / f.columns).toBeCloseTo(0.028125, 9);
    expect(shiftToF(f, { x: 0, y: 0 })).toEqual({ x: 32, y: 0 });
  });

  it("passes every static acceptance check (E embed, census, manifests)", () => {
    expect(validateTerrainF(f, e)).toEqual([]);
  });

  it("generated only the 5,376 new tiles, with the recorded census", () => {
    const total = Object.values(f.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(5376);
    expect(f.paddingCounts).toEqual({ ".": 406, F: 916, L: 4, M: 223, R: 18, S: 3809 });
    expect(f.water.riverTilesApplied).toBe(18);
    expect(f.water.lakeTilesApplied).toBe(4);
  });

  it("places all seven candidates on land", () => {
    expect(f.candidateTileCodes).toEqual({
      "伊丹城": ".", "花隈城": ".", "三木城": ".", "姫路城": ".",
      "八上城": "F", "黒井城": "F", "岸和田城": ".",
    });
    for (const cand of HARIMA_CANDIDATES) {
      expect(f.terrainRows[cand.tile.y]?.[cand.tile.x], cand.name)
        .toBe(f.candidateTileCodes[cand.name]);
    }
  });
});

describe("terrain G Bizen/Mimasaka/Tajima extension (MAP-125)", () => {
  const g = terrainGJson as unknown as TerrainGData;

  it("is 269x168, west 32, same tile scale as F", () => {
    expect(g.columns).toBe(269);
    expect(g.rows).toBe(168);
    expect(g.padWest).toBe(32);
    expect(g.padSouth).toBe(0);
    expect(g.projection.lon0).toBeCloseTo(BIZEN_TERRAIN_EXTENSION.lon0, 9);
    expect(g.projection.lat0).toBeCloseTo(BIZEN_TERRAIN_EXTENSION.lat0, 9);
    expect((g.projection.lon1 - g.projection.lon0) / g.columns).toBeCloseTo(0.028125, 9);
    expect(shiftToG(g, { x: 0, y: 0 })).toEqual({ x: 32, y: 0 });
  });

  it("passes every static acceptance check (F embed, census, manifests)", () => {
    expect(validateTerrainG(g, f)).toEqual([]);
  });

  it("generated only the 5,376 new tiles, with the recorded census", () => {
    const total = Object.values(g.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(5376);
    expect(g.paddingCounts).toEqual({ ".": 478, F: 957, L: 2, M: 119, R: 160, S: 3660 });
    expect(g.water.riverTilesApplied).toBe(160);
    expect(g.water.lakeTilesApplied).toBe(2);
  });

  it("places all six candidates on land", () => {
    expect(g.candidateTileCodes).toEqual({
      "天神山城": "F", "金川城": "F", "岡山城": ".",
      "鶴山城": "F", "竹田城": "F", "此隅山城": ".",
    });
    for (const cand of BIZEN_CANDIDATES) {
      expect(g.terrainRows[cand.tile.y]?.[cand.tile.x], cand.name)
        .toBe(g.candidateTileCodes[cand.name]);
    }
  });
});
