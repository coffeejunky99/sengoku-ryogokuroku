import { describe, expect, it } from "vitest";

import terrainIJson from "./data/tile-map-i.v1.json";
import terrainJJson from "./data/tile-map-j.v1.json";
import { SUO_CANDIDATES, SUO_TERRAIN_EXTENSION } from "./expansion-suo";
import type { TerrainCData } from "./terrain-c";
import {
  KUSHIZAKI_SUGGESTED_TILE,
  shiftToJ,
  validateTerrainJ,
  type TerrainJData,
} from "./terrain-j";

const iBase = terrainIJson as unknown as TerrainCData;
const j = terrainJJson as unknown as TerrainJData;

describe("terrain J Suo/Nagato/western-Iwami extension (MAP-135)", () => {
  it("is 365x184, west 32 + south 16, same tile scale as I", () => {
    expect(j.columns).toBe(365);
    expect(j.rows).toBe(184);
    expect(j.padWest).toBe(32);
    expect(j.padSouth).toBe(16);
    expect(j.projection.lon0).toBeCloseTo(SUO_TERRAIN_EXTENSION.lon0, 9);
    expect(j.projection.lat0).toBeCloseTo(SUO_TERRAIN_EXTENSION.lat0, 9);
    expect((j.projection.lon1 - j.projection.lon0) / j.columns).toBeCloseTo(0.028125, 9);
    expect(shiftToJ(j, { x: 0, y: 0 })).toEqual({ x: 32, y: 0 });
  });

  it("passes every static acceptance check (I embed, census, manifests)", () => {
    expect(validateTerrainJ(j, iBase)).toEqual([]);
  });

  it("generated only the 11,216 new tiles, with the recorded census", () => {
    const total = Object.values(j.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(11216);
    expect(j.paddingCounts).toEqual({ ".": 446, F: 920, L: 7, M: 762, R: 88, S: 8993 });
    expect(j.water.riverTilesApplied).toBe(88);
    expect(j.water.lakeTilesApplied).toBe(6);
  });

  it("places four candidates on land; Kushizaki projection is sea", () => {
    expect(j.candidateTileCodes).toEqual({
      "七尾城": ".", "津和野城": "F", "若山城": "F",
      "高嶺城": "F", "櫛崎城": "S",
    });
    for (const cand of SUO_CANDIDATES) {
      expect(j.terrainRows[cand.tile.y]?.[cand.tile.x], cand.name)
        .toBe(j.candidateTileCodes[cand.name]);
    }
    const s = KUSHIZAKI_SUGGESTED_TILE;
    expect(j.terrainRows[s.y]?.[s.x]).toBe("F");
  });
});
