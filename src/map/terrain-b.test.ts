import { describe, expect, it } from "vitest";

import terrainBJson from "./data/tile-map-b.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import { edgeDistance, shiftToB, validateTerrainB, type TerrainBData } from "./terrain-b";
import type { TileMapData } from "./tile-map";

const b = terrainBJson as unknown as TerrainBData;
const current = tileMapJson as unknown as TileMapData;

describe("wide-area terrain B (CJ 2026-12-27 21:15 selection)", () => {
  it("is 117x128 with north 12 / east 21 padding and CJ's bounds", () => {
    expect(b.columns).toBe(117);
    expect(b.rows).toBe(128);
    expect(b.padNorth).toBe(12);
    expect(b.padEast).toBe(21);
    expect(b.padWest).toBe(0);
    expect(b.padSouth).toBe(0);
    expect(b.projection.lon1).toBeCloseTo(140.840625, 6);
    expect(b.projection.lat1).toBeCloseTo(37.874138, 6);
    // Degrees-per-tile identical to the current grid.
    expect((b.projection.lon1 - b.projection.lon0) / b.columns).toBeCloseTo(2.7 / 96, 12);
    expect((b.projection.lat1 - b.projection.lat0) / b.rows).toBeCloseTo(2.65 / 116, 12);
  });

  it("passes every static acceptance check (embed, shift, census, manifest)", () => {
    expect(validateTerrainB(b, current)).toEqual([]);
  });

  it("places the four B castles on land with the margins CJ computed", () => {
    const byName = new Map(b.targetCastles.map((c) => [c.name, c]));
    expect(byName.get("会津若松城（黒川城）")?.tile).toEqual({ x: 84, y: 16 });
    expect(byName.get("土浦城")?.tile).toEqual({ x: 94, y: 78 });
    expect(byName.get("二本松城")?.tile).toEqual({ x: 102, y: 12 });
    expect(byName.get("水戸城")?.tile).toEqual({ x: 104, y: 65 });
    for (const c of b.targetCastles) {
      expect(edgeDistance(b, c.tile), c.name).toBeGreaterThanOrEqual(12);
      expect(b.terrainRows[c.tile.y]?.[c.tile.x], c.name).toBe(".");
    }
    expect(edgeDistance(b, { x: 84, y: 16 })).toBe(16);
    expect(edgeDistance(b, { x: 94, y: 78 })).toBe(22);
    expect(edgeDistance(b, { x: 102, y: 12 })).toBe(12);
    expect(edgeDistance(b, { x: 104, y: 65 })).toBe(12);
  });

  it("generated only the 3,840 padded tiles, with no ungenerated symbols", () => {
    const total = Object.values(b.paddingCounts).reduce((a, n) => a + n, 0);
    expect(total).toBe(3840);
    expect(b.paddingCounts).toEqual({ S: 1346, F: 959, ".": 1135, M: 191, R: 181, L: 28 });
    expect(b.terrainRows.join("")).not.toContain("?");
  });

  it("draws major rivers and Kasumigaura/Kitaura lakes in the padding only", () => {
    expect(b.water.riverTilesApplied).toBe(181);
    expect(b.water.lakeTilesApplied).toBe(28);
    // Kasumigaura centre tile is lake; Abukuma river tile is river.
    expect(b.terrainRows[80]?.[100]).toBe("L");
    expect(b.terrainRows[20]?.[101]).toBe("R");
    // River lines through Nihonmatsu/Mito castle tiles were excluded.
    expect(b.terrainRows[12]?.[102]).toBe(".");
    expect(b.terrainRows[65]?.[104]).toBe(".");
    expect(b.water.bvmapRiverTiles).toHaveLength(6);
    expect(b.water.bvmapLakeTiles).toHaveLength(110);
  });

  it("records the DEM fetch manifest (110 tiles, 9 of them 404)", () => {
    expect(b.demTiles).toHaveLength(110);
    expect(b.demTiles.filter((t) => t.status === 200)).toHaveLength(101);
    expect(b.demTiles.filter((t) => t.status === 404)).toHaveLength(9);
    const xs = b.demTiles.map((t) => t.x);
    const ys = b.demTiles.map((t) => t.y);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([903, 912]);
    expect([Math.min(...ys), Math.max(...ys)]).toEqual([395, 405]);
  });

  it("records complete, unique source-tile manifests for regeneration", () => {
    // generate_terrain_b.py verifies cached source tiles against these
    // manifests; gaps or duplicates would make regeneration unverifiable.
    const demKeys = b.demTiles.map((t) => `${String(t.x)},${String(t.y)}`);
    expect(new Set(demKeys).size).toBe(110);
    for (const t of b.demTiles) {
      if (t.status === 200) {
        expect(t.bytes, `${String(t.x)},${String(t.y)}`).toBeGreaterThan(0);
        expect(t.sha256).toMatch(/^[0-9a-f]{64}$/);
      } else {
        expect(t.status).toBe(404);
        expect(t.bytes).toBe(0);
        expect(t.sha256).toBeNull();
      }
    }
    const lakeKeys = b.water.bvmapLakeTiles.map(
      (t) => `${String(t.z)},${String(t.x)},${String(t.y)}`,
    );
    expect(new Set(lakeKeys).size).toBe(110);
    expect(b.water.bvmapLakeTiles.every((t) => t.z === 10)).toBe(true);
    const riverKeys = b.water.bvmapRiverTiles.map(
      (t) => `${String(t.z)},${String(t.x)},${String(t.y)}`,
    );
    expect(new Set(riverKeys).size).toBe(6);
    expect(b.water.bvmapRiverTiles.every((t) => t.z === 7)).toBe(true);
    for (const t of [...b.water.bvmapRiverTiles, ...b.water.bvmapLakeTiles]) {
      if (t.status === 200) expect(t.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it("shifts existing castles by exactly (0, +12)", () => {
    for (const c of current.castles) {
      const t = shiftToB(b, { x: c.tile?.x ?? 0, y: c.tile?.y ?? 0 });
      expect(t.x).toBe(c.tile?.x);
      expect(t.y).toBe((c.tile?.y ?? 0) + 12);
    }
  });

  it("detects tampering (negative control)", () => {
    const broken: TerrainBData = {
      ...b,
      terrainRows: b.terrainRows.map((r, y) => (y === 20 ? `?${r.slice(1)}` : r)),
    };
    expect(validateTerrainB(broken, current).length).toBeGreaterThan(0);
  });
});
