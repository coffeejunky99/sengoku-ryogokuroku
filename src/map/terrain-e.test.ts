import { describe, expect, it } from "vitest";

import terrainDJson from "./data/tile-map-d.v1.json";
import terrainEJson from "./data/tile-map-e.v1.json";
import { KINKI_CANDIDATES, KINKI_TERRAIN_EXTENSION } from "./expansion-kinki";
import type { TerrainCData } from "./terrain-c";
import { SHORYUJI_SUGGESTED_TILE, shiftToE, validateTerrainE, type TerrainEData } from "./terrain-e";

const d = terrainDJson as unknown as TerrainCData;
const e = terrainEJson as unknown as TerrainEData;

describe("terrain E Kinki extension (MAP-119)", () => {
  it("is 205x168, west 16 / south 16, same tile scale as D", () => {
    expect(e.columns).toBe(205);
    expect(e.rows).toBe(168);
    expect(e.padWest).toBe(16);
    expect(e.padSouth).toBe(16);
    expect(e.projection.lon0).toBeCloseTo(KINKI_TERRAIN_EXTENSION.lon0, 9);
    expect(e.projection.lat0).toBeCloseTo(KINKI_TERRAIN_EXTENSION.lat0, 9);
    expect((e.projection.lon1 - e.projection.lon0) / e.columns).toBeCloseTo(0.028125, 9);
    expect(shiftToE(e, { x: 0, y: 0 })).toEqual({ x: 16, y: 0 });
  });

  it("passes every static acceptance check (D embed, census, manifests)", () => {
    expect(validateTerrainE(e, d)).toEqual([]);
  });

  it("generated only the 5,712 new tiles, with the recorded census", () => {
    const total = Object.values(e.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(5712);
    expect(e.paddingCounts).toEqual({ ".": 326, F: 760, L: 33, M: 314, R: 117, S: 4162 });
    expect(e.water.riverTilesApplied).toBe(117);
    expect(e.water.lakeTilesApplied).toBe(33);
  });

  it("places five candidates on land; Shoryuji projection is river, suggestion is forest", () => {
    expect(e.candidateTileCodes).toEqual({
      "神戸城": ".", "大河内城": "F", "勝龍寺城": "R",
      "多聞山城": ".", "飯盛城": "F", "高屋城": ".",
    });
    for (const cand of KINKI_CANDIDATES) {
      expect(e.terrainRows[cand.tile.y]?.[cand.tile.x], cand.name)
        .toBe(e.candidateTileCodes[cand.name]);
    }
    expect(e.terrainRows[SHORYUJI_SUGGESTED_TILE.y]?.[SHORYUJI_SUGGESTED_TILE.x]).toBe("F");
  });
});
