import { describe, expect, it } from "vitest";

import tileMapJson from "./data/tile-map.v3.json";
import { marchPathBetween, marchPathForRoute, marchPositionAt } from "./march-path";
import type { TileMapData } from "./tile-map";

const data = tileMapJson as unknown as TileMapData;
const roadKeys = new Set(data.roadTiles.map(([x, y]) => `${String(x)},${String(y)}`));

describe("marchPathForRoute", () => {
  it("finds a contiguous road-tile path for all 13 routes", () => {
    expect(data.routes).toHaveLength(13);
    for (const route of data.routes) {
      const path = marchPathForRoute(data, route.id);
      expect(path, route.id).not.toBeNull();
      if (!path) continue;
      const from = data.castles.find((c) => c.id === route.fromCastleId);
      const to = data.castles.find((c) => c.id === route.toCastleId);
      expect(path.tiles[0]).toEqual(from?.tile);
      expect(path.tiles[path.tiles.length - 1]).toEqual(to?.tile);
      expect(path.lengthTiles).toBeGreaterThan(0);
      for (let i = 0; i < path.tiles.length; i++) {
        const t = path.tiles[i] as { x: number; y: number };
        expect(roadKeys.has(`${String(t.x)},${String(t.y)}`), `${route.id} tile ${String(i)}`).toBe(true);
        const terrain = data.terrainRows[t.y]?.[t.x];
        expect(terrain).not.toBe("S");
        expect(terrain).not.toBe("L");
        if (i > 0) {
          const p = path.tiles[i - 1] as { x: number; y: number };
          expect(Math.max(Math.abs(t.x - p.x), Math.abs(t.y - p.y))).toBe(1);
        }
      }
    }
  });

  it("returns null for an unknown route", () => {
    expect(marchPathForRoute(data, "route_nope")).toBeNull();
  });

  // Regression (CJ 2026-12-27 05:15): the Kaizu-Minowa leg's plain
  // shortest road-tile path ran through Katsurao, so CJ suppressed the
  // unit marker on that leg in both directions. Route legs must avoid
  // third castles; the bypass road tiles east of Katsurao keep the leg
  // on drawn roads without a long detour.
  it("never passes through a third castle, in either direction, for all 13 routes", () => {
    for (const route of data.routes) {
      const legs = [
        marchPathForRoute(data, route.id),
        marchPathBetween(data, route.toCastleId, route.fromCastleId, { avoidIntermediateCastles: true }),
      ];
      for (const path of legs) {
        expect(path, route.id).not.toBeNull();
        if (!path) continue;
        const tileKeys = new Set(path.tiles.map((t) => `${String(t.x)},${String(t.y)}`));
        for (const castle of data.castles) {
          if (castle.id === route.fromCastleId || castle.id === route.toCastleId) continue;
          const t = castle.tile as { x: number; y: number };
          expect(tileKeys.has(`${String(t.x)},${String(t.y)}`), `${route.id} via ${castle.id}`).toBe(false);
        }
      }
    }
    const kaizuMinowa = marchPathForRoute(data, "route_kaizu_minowa");
    expect(kaizuMinowa?.lengthTiles).toBeLessThan(40);
  });
});

describe("marchPathBetween", () => {
  it("is deterministic and symmetric in length", () => {
    const a = marchPathBetween(data, "castle_kasugayama", "castle_odawara");
    const b = marchPathBetween(data, "castle_kasugayama", "castle_odawara");
    const rev = marchPathBetween(data, "castle_odawara", "castle_kasugayama");
    expect(a).toEqual(b);
    expect(a?.lengthTiles).toBeCloseTo(rev?.lengthTiles ?? -1, 10);
    expect(rev?.tiles[0]).toEqual(a?.tiles[a.tiles.length - 1]);
  });

  it("handles same castle and unknown castles", () => {
    const same = marchPathBetween(data, "castle_kaizu", "castle_kaizu");
    expect(same?.tiles).toHaveLength(1);
    expect(same?.lengthTiles).toBe(0);
    expect(marchPathBetween(data, "castle_nope", "castle_kaizu")).toBeNull();
    expect(marchPathBetween(data, "castle_kaizu", "castle_nope")).toBeNull();
  });
});

describe("marchPositionAt", () => {
  it("starts and ends at the castle positions and clamps progress", () => {
    const path = marchPathForRoute(data, "route_kasugayama_sakado");
    expect(path).not.toBeNull();
    if (!path) return;
    const from = data.castles.find((c) => c.id === "castle_kasugayama");
    const to = data.castles.find((c) => c.id === "castle_sakado");
    expect(marchPositionAt(data, path, 0)).toEqual(from?.position);
    expect(marchPositionAt(data, path, 1)).toEqual(to?.position);
    expect(marchPositionAt(data, path, -1)).toEqual(from?.position);
    expect(marchPositionAt(data, path, 2)).toEqual(to?.position);
  });

  it("moves monotonically along the polyline at constant speed", () => {
    const path = marchPathBetween(data, "castle_kasugayama", "castle_odawara");
    expect(path).not.toBeNull();
    if (!path) return;
    let prev = marchPositionAt(data, path, 0);
    let travelled = 0;
    const steps = 20;
    for (let i = 1; i <= steps; i++) {
      const pos = marchPositionAt(data, path, i / steps);
      travelled += Math.hypot(pos.x - prev.x, pos.y - prev.y);
      prev = pos;
    }
    // Chord sum of sampled points approaches the polyline length from below.
    expect(travelled).toBeLessThanOrEqual(path.lengthTiles * data.tileSize + 1e-9);
    expect(travelled).toBeGreaterThan(path.lengthTiles * data.tileSize * 0.9);
  });
});
