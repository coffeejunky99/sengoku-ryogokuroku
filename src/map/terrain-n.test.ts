import { describe, expect, it } from "vitest";

import terrainMJson from "./data/tile-map-m.v1.json";
import terrainNJson from "./data/tile-map-n.v1.json";
import { SATSUMA_HYUGA_CANDIDATES, SATSUMA_HYUGA_TERRAIN_EXTENSION } from "./expansion-satsuma-hyuga";
import type { TerrainCData } from "./terrain-c";
import {
  shiftToN,
  TERRAIN_N_SUGGESTED_LAND,
  validateTerrainN,
  type TerrainNData,
} from "./terrain-n";

const mBase = terrainMJson as unknown as TerrainCData;
const m = terrainNJson as unknown as TerrainNData;

describe("terrain N Satsuma/Hyuga/Osumi extension (MAP-149)", () => {
  it("is 405x304, south 32, same tile scale as M", () => {
    expect(m.columns).toBe(405);
    expect(m.rows).toBe(304);
    expect(m.padWest).toBe(0);
    expect(m.padSouth).toBe(32);
    expect(m.projection.lon0).toBeCloseTo(SATSUMA_HYUGA_TERRAIN_EXTENSION.lon0, 9);
    expect(m.projection.lat0).toBeCloseTo(SATSUMA_HYUGA_TERRAIN_EXTENSION.lat0, 9);
    expect((m.projection.lon1 - m.projection.lon0) / m.columns).toBeCloseTo(0.028125, 9);
    expect(shiftToN(m, { x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
  });

  it("passes every static acceptance check (M embed, census, manifests)", () => {
    expect(validateTerrainN(m, mBase)).toEqual([]);
  });

  it("generated only the 12,960 new southern tiles, with the recorded census", () => {
    const total = Object.values(m.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(12960);
    expect(m.paddingCounts).toEqual({ ".": 268, F: 268, M: 66, R: 8, S: 12350 });
    expect(m.water.riverTilesApplied).toBe(8);
    expect(m.water.lakeTilesApplied).toBe(0);
  });

  it("places nine candidates on land; Miyakonojo projects on a river tile", () => {
    expect(m.candidateTileCodes).toEqual({
      "松尾城": "F", "佐土原城": ".", "飫肥城": ".", "都之城": "R",
      "志布志城": ".", "高山城": "F", "内城": ".", "清色城": ".",
      "知覧城": ".", "大口城": ".",
    });
    for (const cand of SATSUMA_HYUGA_CANDIDATES) {
      expect(m.terrainRows[cand.tile.y]?.[cand.tile.x], cand.name)
        .toBe(m.candidateTileCodes[cand.name]);
    }
    // The river candidate is not silently moved; the suggested
    // land tile is a proposal for CJ.
    expect(TERRAIN_N_SUGGESTED_LAND.map((s) => s.name)).toEqual(["都之城"]);
    for (const s of TERRAIN_N_SUGGESTED_LAND) {
      const code = m.terrainRows[s.suggested.y]?.[s.suggested.x];
      expect(code, s.name).toBeDefined();
      expect("SLR".includes(code ?? "S"), s.name).toBe(false);
    }
  });
});
