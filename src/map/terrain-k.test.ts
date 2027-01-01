import { describe, expect, it } from "vitest";

import terrainJJson from "./data/tile-map-j.v1.json";
import terrainKJson from "./data/tile-map-k.v1.json";
import { KYUSHU_NORTH_CANDIDATES, KYUSHU_NORTH_TERRAIN_EXTENSION } from "./expansion-kyushu-north";
import type { TerrainCData } from "./terrain-c";
import {
  shiftToK,
  validateTerrainK,
  type TerrainKData,
} from "./terrain-k";

const jBase = terrainJJson as unknown as TerrainCData;
const k = terrainKJson as unknown as TerrainKData;

describe("terrain K northern-Kyushu extension (MAP-138)", () => {
  it("is 397x208, west 32 + south 24, same tile scale as J", () => {
    expect(k.columns).toBe(397);
    expect(k.rows).toBe(208);
    expect(k.padWest).toBe(32);
    expect(k.padSouth).toBe(24);
    expect(k.projection.lon0).toBeCloseTo(KYUSHU_NORTH_TERRAIN_EXTENSION.lon0, 9);
    expect(k.projection.lat0).toBeCloseTo(KYUSHU_NORTH_TERRAIN_EXTENSION.lat0, 9);
    expect((k.projection.lon1 - k.projection.lon0) / k.columns).toBeCloseTo(0.028125, 9);
    expect(shiftToK(k, { x: 0, y: 0 })).toEqual({ x: 32, y: 0 });
  });

  it("passes every static acceptance check (J embed, census, manifests)", () => {
    expect(validateTerrainK(k, jBase)).toEqual([]);
  });

  it("generated only the 15,416 new tiles, with the recorded census", () => {
    const total = Object.values(k.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(15416);
    expect(k.paddingCounts).toEqual({ ".": 681, F: 1472, L: 24, M: 449, R: 161, S: 12629 });
    expect(k.water.riverTilesApplied).toBe(161);
    expect(k.water.lakeTilesApplied).toBe(24);
  });

  it("places all seven candidates on land", () => {
    expect(k.candidateTileCodes).toEqual({
      "門司城": ".", "馬ヶ岳城": ".", "長岩城": "M",
      "立花山城": "F", "宝満山城": "M", "古処山城": "M", "高祖城": "F",
    });
    for (const cand of KYUSHU_NORTH_CANDIDATES) {
      expect(k.terrainRows[cand.tile.y]?.[cand.tile.x], cand.name)
        .toBe(k.candidateTileCodes[cand.name]);
    }
    // Kushizaki anchor (J suggested land (13,170) shifted +32) stays forest,
    // immediately north of Moji plain across the Kanmon strait.
    expect(k.terrainRows[170]?.[45]).toBe("F");
    expect(k.terrainRows[171]?.[45]).toBe(".");
  });
});
