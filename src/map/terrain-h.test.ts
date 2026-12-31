import { describe, expect, it } from "vitest";

import terrainGJson from "./data/tile-map-g.v1.json";
import terrainHJson from "./data/tile-map-h.v1.json";
import { BITCHU_CANDIDATES, BITCHU_TERRAIN_EXTENSION } from "./expansion-bitchu";
import type { TerrainCData } from "./terrain-c";
import {
  BITCHU_MATSUYAMA_SUGGESTED_TILE,
  shiftToH,
  validateTerrainH,
  type TerrainHData,
} from "./terrain-h";

const g = terrainGJson as unknown as TerrainCData;
const h = terrainHJson as unknown as TerrainHData;

describe("terrain H Bitchu/Bingo/Inaba extension (MAP-128)", () => {
  it("is 301x168, west 32, same tile scale as G", () => {
    expect(h.columns).toBe(301);
    expect(h.rows).toBe(168);
    expect(h.padWest).toBe(32);
    expect(h.padSouth).toBe(0);
    expect(h.projection.lon0).toBeCloseTo(BITCHU_TERRAIN_EXTENSION.lon0, 9);
    expect(h.projection.lat0).toBeCloseTo(BITCHU_TERRAIN_EXTENSION.lat0, 9);
    expect((h.projection.lon1 - h.projection.lon0) / h.columns).toBeCloseTo(0.028125, 9);
    expect(shiftToH(h, { x: 0, y: 0 })).toEqual({ x: 32, y: 0 });
  });

  it("passes every static acceptance check (G embed, census, manifests)", () => {
    expect(validateTerrainH(h, g)).toEqual([]);
  });

  it("generated only the 5,376 new tiles, with the recorded census", () => {
    const total = Object.values(h.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(5376);
    expect(h.paddingCounts).toEqual({ ".": 296, F: 1201, L: 36, M: 69, R: 118, S: 3656 });
    expect(h.water.riverTilesApplied).toBe(118);
    expect(h.water.lakeTilesApplied).toBe(36);
  });

  it("places five candidates on land; Bitchu-Matsuyama projection is river", () => {
    expect(h.candidateTileCodes).toEqual({
      "備中松山城": "R", "猿掛城": "F", "神辺城": ".",
      "三原城": ".", "鳥取城": "F", "若桜鬼ヶ城": "M",
    });
    for (const cand of BITCHU_CANDIDATES) {
      expect(h.terrainRows[cand.tile.y]?.[cand.tile.x], cand.name)
        .toBe(h.candidateTileCodes[cand.name]);
    }
    const s = BITCHU_MATSUYAMA_SUGGESTED_TILE;
    expect(h.terrainRows[s.y]?.[s.x]).toBe("F");
  });
});
