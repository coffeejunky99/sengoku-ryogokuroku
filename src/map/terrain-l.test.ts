import { describe, expect, it } from "vitest";

import terrainKJson from "./data/tile-map-k.v1.json";
import terrainLJson from "./data/tile-map-l.v1.json";
import { HIZEN_CHIKUGO_CANDIDATES, HIZEN_CHIKUGO_TERRAIN_EXTENSION } from "./expansion-hizen-chikugo";
import type { TerrainCData } from "./terrain-c";
import {
  shiftToL,
  validateTerrainL,
  type TerrainLData,
} from "./terrain-l";

const kBase = terrainKJson as unknown as TerrainCData;
const l = terrainLJson as unknown as TerrainLData;

describe("terrain L Hizen/Chikugo extension (MAP-141)", () => {
  it("is 405x248, west 8 + south 40, same tile scale as K", () => {
    expect(l.columns).toBe(405);
    expect(l.rows).toBe(248);
    expect(l.padWest).toBe(8);
    expect(l.padSouth).toBe(40);
    expect(l.projection.lon0).toBeCloseTo(HIZEN_CHIKUGO_TERRAIN_EXTENSION.lon0, 9);
    expect(l.projection.lat0).toBeCloseTo(HIZEN_CHIKUGO_TERRAIN_EXTENSION.lat0, 9);
    expect((l.projection.lon1 - l.projection.lon0) / l.columns).toBeCloseTo(0.028125, 9);
    expect(shiftToL(l, { x: 0, y: 0 })).toEqual({ x: 8, y: 0 });
  });

  it("passes every static acceptance check (K embed, census, manifests)", () => {
    expect(validateTerrainL(l, kBase)).toEqual([]);
  });

  it("generated only the 17,864 new tiles, with the recorded census", () => {
    const total = Object.values(l.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(17864);
    expect(l.paddingCounts).toEqual({ ".": 600, F: 1323, L: 61, M: 557, R: 136, S: 15187 });
    expect(l.water.riverTilesApplied).toBe(136);
    expect(l.water.lakeTilesApplied).toBe(57);
  });

  it("places all five candidates on land", () => {
    expect(l.candidateTileCodes).toEqual({
      "獅子ケ城": "F", "須古城": ".", "柳川城": ".", "三城城": ".", "日野江城": ".",
    });
    for (const cand of HIZEN_CHIKUGO_CANDIDATES) {
      expect(l.terrainRows[cand.tile.y]?.[cand.tile.x], cand.name)
        .toBe(l.candidateTileCodes[cand.name]);
    }
  });
});
