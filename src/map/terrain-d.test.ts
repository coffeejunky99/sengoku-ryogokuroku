import { describe, expect, it } from "vitest";

import terrainCJson from "./data/tile-map-c.v1.json";
import terrainDJson from "./data/tile-map-d.v1.json";
import { MINO_OMI_CANDIDATES, MINO_OMI_TERRAIN_EXTENSION } from "./expansion-mino-omi";
import type { TerrainCData } from "./terrain-c";
import { NAEGI_SUGGESTED_TILE, shiftToD, validateTerrainD, type TerrainDData } from "./terrain-d";

const c = terrainCJson as unknown as TerrainCData;
const d = terrainDJson as unknown as TerrainDData;

describe("terrain D Mino/Omi extension (MAP-116)", () => {
  it("is 189x152, west 32, same tile scale as C", () => {
    expect(d.columns).toBe(189);
    expect(d.rows).toBe(152);
    expect(d.padWest).toBe(32);
    expect(d.padSouth).toBe(0);
    expect(d.projection.lon0).toBeCloseTo(MINO_OMI_TERRAIN_EXTENSION.lon0, 9);
    expect(d.projection.lat0).toBeCloseTo(MINO_OMI_TERRAIN_EXTENSION.lat0, 9);
    expect((d.projection.lon1 - d.projection.lon0) / d.columns).toBeCloseTo(0.028125, 9);
    expect(shiftToD(d, { x: 0, y: 0 })).toEqual({ x: 32, y: 0 });
  });

  it("passes every static acceptance check (C embed, census, manifests)", () => {
    expect(validateTerrainD(d, c)).toEqual([]);
  });

  it("generated only the 4,864 new tiles, with the recorded census", () => {
    const total = Object.values(d.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(4864);
    expect(d.paddingCounts).toEqual({ ".": 564, F: 995, L: 109, M: 252, R: 157, S: 2787 });
    expect(d.water.riverTilesApplied).toBe(157);
    expect(d.water.lakeTilesApplied).toBe(109);
  });

  it("places five candidates on land; Naegi projection is river, suggestion is forest", () => {
    expect(d.candidateTileCodes).toEqual({
      "郡上八幡城": "F", "苗木城": "R", "大垣城": ".",
      "小谷城": "F", "観音寺城": "F", "坂本城": ".",
    });
    for (const cand of MINO_OMI_CANDIDATES) {
      expect(d.terrainRows[cand.tile.y]?.[cand.tile.x], cand.name)
        .toBe(d.candidateTileCodes[cand.name]);
    }
    expect(d.terrainRows[NAEGI_SUGGESTED_TILE.y]?.[NAEGI_SUGGESTED_TILE.x]).toBe("F");
    // Sakamoto borders Lake Biwa directly to its east.
    expect(d.terrainRows[123]?.[13]).toBe("L");
  });
});
