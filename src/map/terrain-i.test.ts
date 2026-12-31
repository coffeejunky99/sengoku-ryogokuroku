import { describe, expect, it } from "vitest";

import terrainHJson from "./data/tile-map-h.v1.json";
import terrainIJson from "./data/tile-map-i.v1.json";
import { AKI_CANDIDATES, AKI_TERRAIN_EXTENSION } from "./expansion-aki";
import type { TerrainCData } from "./terrain-c";
import {
  YOSHIDA_KORIYAMA_SUGGESTED_TILE,
  shiftToI,
  validateTerrainI,
  type TerrainIData,
} from "./terrain-i";

const hBase = terrainHJson as unknown as TerrainCData;
const h = terrainIJson as unknown as TerrainIData;

describe("terrain I Aki/Izumo/Hoki/Iwami extension (MAP-131)", () => {
  it("is 333x168, west 32, same tile scale as H", () => {
    expect(h.columns).toBe(333);
    expect(h.rows).toBe(168);
    expect(h.padWest).toBe(32);
    expect(h.padSouth).toBe(0);
    expect(h.projection.lon0).toBeCloseTo(AKI_TERRAIN_EXTENSION.lon0, 9);
    expect(h.projection.lat0).toBeCloseTo(AKI_TERRAIN_EXTENSION.lat0, 9);
    expect((h.projection.lon1 - h.projection.lon0) / h.columns).toBeCloseTo(0.028125, 9);
    expect(shiftToI(h, { x: 0, y: 0 })).toEqual({ x: 32, y: 0 });
  });

  it("passes every static acceptance check (H embed, census, manifests)", () => {
    expect(validateTerrainI(h, hBase)).toEqual([]);
  });

  it("generated only the 5,376 new tiles, with the recorded census", () => {
    const total = Object.values(h.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(5376);
    expect(h.paddingCounts).toEqual({ ".": 110, F: 749, L: 1, M: 139, R: 30, S: 4347 });
    expect(h.water.riverTilesApplied).toBe(30);
    expect(h.water.lakeTilesApplied).toBe(0);
  });

  it("places five candidates on land; Yoshida-Koriyama projection is river", () => {
    expect(h.candidateTileCodes).toEqual({
      "吉田郡山城": "R", "佐東銀山城": "F", "日野山城": "F",
      "月山富田城": "F", "羽衣石城": "F", "山吹城": "F",
    });
    for (const cand of AKI_CANDIDATES) {
      expect(h.terrainRows[cand.tile.y]?.[cand.tile.x], cand.name)
        .toBe(h.candidateTileCodes[cand.name]);
    }
    const s = YOSHIDA_KORIYAMA_SUGGESTED_TILE;
    expect(h.terrainRows[s.y]?.[s.x]).toBe("F");
  });
});
