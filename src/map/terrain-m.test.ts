import { describe, expect, it } from "vitest";

import terrainLJson from "./data/tile-map-l.v1.json";
import terrainMJson from "./data/tile-map-m.v1.json";
import { HIGO_BUNGO_CANDIDATES, HIGO_BUNGO_TERRAIN_EXTENSION } from "./expansion-higo-bungo";
import type { TerrainCData } from "./terrain-c";
import {
  shiftToM,
  TERRAIN_M_SUGGESTED_LAND,
  validateTerrainM,
  type TerrainMData,
} from "./terrain-m";

const lBase = terrainLJson as unknown as TerrainCData;
const m = terrainMJson as unknown as TerrainMData;

describe("terrain M Higo/Bungo extension (MAP-145)", () => {
  it("is 405x272, south 24, same tile scale as L", () => {
    expect(m.columns).toBe(405);
    expect(m.rows).toBe(272);
    expect(m.padWest).toBe(0);
    expect(m.padSouth).toBe(24);
    expect(m.projection.lon0).toBeCloseTo(HIGO_BUNGO_TERRAIN_EXTENSION.lon0, 9);
    expect(m.projection.lat0).toBeCloseTo(HIGO_BUNGO_TERRAIN_EXTENSION.lat0, 9);
    expect((m.projection.lon1 - m.projection.lon0) / m.columns).toBeCloseTo(0.028125, 9);
    expect(shiftToM(m, { x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
  });

  it("passes every static acceptance check (L embed, census, manifests)", () => {
    expect(validateTerrainM(m, lBase)).toEqual([]);
  });

  it("generated only the 9,720 new southern tiles, with the recorded census", () => {
    const total = Object.values(m.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(9720);
    expect(m.paddingCounts).toEqual({ ".": 361, F: 525, M: 107, R: 92, S: 8635 });
    expect(m.water.riverTilesApplied).toBe(92);
    expect(m.water.lakeTilesApplied).toBe(0);
  });

  it("places six candidates on land; Hitoyoshi/Oka project on river tiles", () => {
    expect(m.candidateTileCodes).toEqual({
      "隈本城": ".", "宇土古城": ".", "志岐城": ".", "人吉城": "R",
      "水俣城": "F", "角牟礼城": "F", "岡城": "R", "臼杵城": "F",
    });
    for (const cand of HIGO_BUNGO_CANDIDATES) {
      expect(m.terrainRows[cand.tile.y]?.[cand.tile.x], cand.name)
        .toBe(m.candidateTileCodes[cand.name]);
    }
    // River candidates are not silently moved; suggested land
    // tiles are proposals for CJ.
    expect(TERRAIN_M_SUGGESTED_LAND.map((s) => s.name)).toEqual(["人吉城", "岡城"]);
    for (const s of TERRAIN_M_SUGGESTED_LAND) {
      const code = m.terrainRows[s.suggested.y]?.[s.suggested.x];
      expect(code, s.name).toBeDefined();
      expect("SLR".includes(code ?? "S"), s.name).toBe(false);
    }
  });
});
