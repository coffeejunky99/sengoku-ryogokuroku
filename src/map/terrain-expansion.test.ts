import { describe, expect, it } from "vitest";

import type { CastleDataset } from "./castles";
import castlesJson from "./data/castles-japan.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { MapProjection } from "./expansion";
import {
  embedTerrainRows,
  planTerrainExpansion,
  slippyTileCount,
} from "./terrain-expansion";
import type { TileMapData } from "./tile-map";

const castles = (castlesJson as CastleDataset).castles;
const tileMap = tileMapJson as unknown as TileMapData & { projection: MapProjection };
// MAP-89 placements on the current grid.
const targets = [
  { name: "会津若松城（黒川城）", tile: { x: 84, y: 4 } },
  { name: "土浦城", tile: { x: 94, y: 66 } },
];
const plan = planTerrainExpansion(tileMap, tileMap.projection, targets, castles);

describe("wide-area terrain expansion plan (Aizu/Tsuchiura)", () => {
  it("pads north/east only, keeping tile scale and projection density", () => {
    expect(plan.padWest).toBe(0);
    expect(plan.padSouth).toBe(0);
    expect(plan.padNorth).toBe(8);
    expect(plan.padEast).toBe(11);
    expect(plan.columns).toBe(107);
    expect(plan.rows).toBe(124);
    const degLon = (p: MapProjection, cols: number) => (p.lon1 - p.lon0) / cols;
    const degLat = (p: MapProjection, rows: number) => (p.lat1 - p.lat0) / rows;
    expect(degLon(plan.projection, plan.columns)).toBeCloseTo(
      degLon(tileMap.projection, tileMap.columns),
      12,
    );
    expect(degLat(plan.projection, plan.rows)).toBeCloseTo(
      degLat(tileMap.projection, tileMap.rows),
      12,
    );
    expect(plan.projection.lon0).toBe(tileMap.projection.lon0);
    expect(plan.projection.lat0).toBe(tileMap.projection.lat0);
    expect(plan.projection.lon1).toBeCloseTo(140.559, 3);
    expect(plan.projection.lat1).toBeCloseTo(37.783, 3);
  });

  it("gives both targets and every placed castle >=12 tiles of margin", () => {
    for (const t of plan.targets) expect(t.edgeDistanceTiles).toBeGreaterThanOrEqual(12);
    expect(plan.targets[0]?.tile).toEqual({ x: 84, y: 12 });
    expect(plan.targets[1]?.tile).toEqual({ x: 94, y: 74 });
    for (const c of tileMap.castles) {
      const x = (c.tile?.x ?? 0) + plan.padWest;
      const y = (c.tile?.y ?? 0) + plan.padNorth;
      expect(Math.min(x, y, plan.columns - 1 - x, plan.rows - 1 - y), c.name)
        .toBeGreaterThanOrEqual(12);
    }
  });

  it("embeds existing terrain verbatim; only the padded area is unknown", () => {
    const rows = embedTerrainRows(tileMap, plan);
    expect(rows).toHaveLength(plan.rows);
    for (const r of rows) expect(r).toHaveLength(plan.columns);
    for (let y = 0; y < tileMap.rows; y++) {
      expect(rows[y + plan.padNorth]?.slice(plan.padWest, plan.padWest + tileMap.columns))
        .toBe(tileMap.terrainRows[y]);
    }
    const unknown = rows.join("").split("").filter((ch) => ch === "?").length;
    expect(unknown).toBe(plan.unknownTileCount);
    expect(plan.unknownTileCount).toBe(107 * 124 - 96 * 116);
    // Road tiles shift by the same constant offset and stay in bounds.
    for (const [x, y] of tileMap.roadTiles) {
      expect(rows[y + plan.padNorth]?.[x + plan.padWest]).not.toBe("?");
    }
  });

  it("reports GSI z=10 fetch counts and newly in-bounds reference castles", () => {
    expect(slippyTileCount(tileMap.projection, 10)).toBe(80);
    expect(plan.gsiTilesBefore).toBe(80);
    expect(plan.gsiTilesAfter).toBe(99);
    expect(plan.newlyInBounds.map((c) => c.name).sort()).toEqual(["二本松城", "水戸城"]);
    for (const c of plan.newlyInBounds) {
      expect(c.tile.x).toBeGreaterThanOrEqual(0);
      expect(c.tile.x).toBeLessThan(plan.columns);
      expect(c.tile.y).toBeGreaterThanOrEqual(0);
      expect(c.tile.y).toBeLessThan(plan.rows);
    }
  });

  it("pins Nihonmatsu/Mito tiles on the expanded grid (MAP-91 hand calc, code-verified)", () => {
    // Era/lord/kamon checked 2026-12-27 17:45 (Nihonmatsu = Hatakeyama
    // Yoshikuni, Mito = Edo Tadamichi in 1561); here only the geometry:
    // both are inside the 107x124 grid but short of the 12-tile margin.
    const nihonmatsu = plan.newlyInBounds.find((c) => c.name === "二本松城");
    const mito = plan.newlyInBounds.find((c) => c.name === "水戸城");
    expect(nihonmatsu?.tile).toEqual({ x: 102, y: 8 });
    expect(mito?.tile).toEqual({ x: 104, y: 61 });
    const edge = (t: { x: number; y: number }) =>
      Math.min(t.x, t.y, plan.columns - 1 - t.x, plan.rows - 1 - t.y);
    expect(nihonmatsu && edge(nihonmatsu.tile)).toBe(4);
    expect(mito && edge(mito.tile)).toBe(2);
    // Option B (both castles with full margin): pad north 12 / east 21.
    const optionB = planTerrainExpansion(tileMap, tileMap.projection, [
      ...targets,
      { name: "二本松城", tile: { x: 102, y: 0 } },
      { name: "水戸城", tile: { x: 104, y: 53 } },
    ], castles);
    expect(optionB.padNorth).toBe(12);
    expect(optionB.padEast).toBe(21);
    expect(optionB.columns).toBe(117);
    expect(optionB.rows).toBe(128);
    expect(optionB.unknownTileCount).toBe(3840);
    for (const t of optionB.targets) expect(t.edgeDistanceTiles).toBeGreaterThanOrEqual(12);
  });

  it("is deterministic and margin-driven", () => {
    expect(planTerrainExpansion(tileMap, tileMap.projection, targets, castles)).toEqual(plan);
    const wide = planTerrainExpansion(tileMap, tileMap.projection, targets, castles, 16);
    expect(wide.padNorth).toBe(12);
    expect(wide.padEast).toBe(15);
    for (const t of wide.targets) expect(t.edgeDistanceTiles).toBeGreaterThanOrEqual(16);
  });
});
