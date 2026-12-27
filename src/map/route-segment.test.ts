import { describe, expect, it } from "vitest";

import routeSegmentsJson from "./data/route-segments.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import { marchPathForRoute } from "./march-path";
import {
  routeSegmentGeometry,
  validateRouteSegments,
  type RouteSegmentData,
} from "./route-segment";
import type { TileMapData } from "./tile-map";

const data = tileMapJson as unknown as TileMapData;
const segments = routeSegmentsJson as unknown as RouteSegmentData;
const roadKeys = new Set(data.roadTiles.map(([x, y]) => `${String(x)},${String(y)}`));
const castleById = new Map(data.castles.map((c) => [c.id, c]));

describe("explicit route segments", () => {
  it("validate cleanly against the tile map", () => {
    expect(validateRouteSegments(data, segments)).toEqual([]);
    expect(segments.segments).toHaveLength(13);
  });

  // CJ 2026-12-27 09:15 re-integration condition: explicit segment shape
  // with endpoint, third-castle-avoidance and bidirectional checks.
  it("give endpoint-exact, road-bound, third-castle-free geometry in both directions", () => {
    for (const route of data.routes) {
      const forward = routeSegmentGeometry(data, segments, route.id, "forward");
      const reverse = routeSegmentGeometry(data, segments, route.id, "reverse");
      expect(forward, route.id).not.toBeNull();
      expect(reverse, route.id).not.toBeNull();
      if (!forward || !reverse) continue;

      const from = castleById.get(route.fromCastleId);
      const to = castleById.get(route.toCastleId);
      expect(forward.fromCastleId).toBe(route.fromCastleId);
      expect(forward.toCastleId).toBe(route.toCastleId);
      expect(reverse.fromCastleId).toBe(route.toCastleId);
      expect(reverse.toCastleId).toBe(route.fromCastleId);
      expect(forward.tiles[0]).toEqual(from?.tile);
      expect(forward.tiles[forward.tiles.length - 1]).toEqual(to?.tile);
      expect(forward.points[0]).toEqual(from?.position);
      expect(forward.points[forward.points.length - 1]).toEqual(to?.position);
      expect(reverse.tiles).toEqual([...forward.tiles].reverse());
      expect(reverse.points).toEqual([...forward.points].reverse());
      expect(reverse.lengthTiles).toBe(forward.lengthTiles);

      const tileKeys = new Set(forward.tiles.map((t) => `${String(t.x)},${String(t.y)}`));
      for (const castle of data.castles) {
        if (castle.id === route.fromCastleId || castle.id === route.toCastleId) continue;
        const t = castle.tile as { x: number; y: number };
        expect(tileKeys.has(`${String(t.x)},${String(t.y)}`), `${route.id} via ${castle.id}`).toBe(false);
      }
      forward.tiles.forEach((t, i) => {
        expect(roadKeys.has(`${String(t.x)},${String(t.y)}`), `${route.id} tile ${String(i)}`).toBe(true);
        if (i > 0) {
          const p = forward.tiles[i - 1] as { x: number; y: number };
          expect(Math.max(Math.abs(t.x - p.x), Math.abs(t.y - p.y))).toBe(1);
        }
      });
    }
  });

  it("pin the Kaizu-Minowa bypass east of Katsurao", () => {
    const forward = routeSegmentGeometry(data, segments, "route_kaizu_minowa", "forward");
    const reverse = routeSegmentGeometry(data, segments, "route_kaizu_minowa", "reverse");
    expect(forward).not.toBeNull();
    expect(reverse).not.toBeNull();
    if (!forward || !reverse) return;
    const keys = forward.tiles.map((t) => `${String(t.x)},${String(t.y)}`);
    expect(keys).toContain("23,49");
    expect(keys).toContain("23,50");
    expect(keys).toContain("24,51");
    const katsurao = castleById.get("castle_katsurao")?.tile as { x: number; y: number };
    expect(keys).not.toContain(`${String(katsurao.x)},${String(katsurao.y)}`);
    expect(forward.lengthTiles).toBeLessThan(40);
    expect(reverse.tiles[0]).toEqual(castleById.get("castle_minowa")?.tile);
    expect(reverse.tiles[reverse.tiles.length - 1]).toEqual(castleById.get("castle_kaizu")?.tile);
  });

  it("match the current march-path geometry so the pinned shape cannot drift silently", () => {
    for (const route of data.routes) {
      const explicit = routeSegmentGeometry(data, segments, route.id, "forward");
      const computed = marchPathForRoute(data, route.id);
      expect(explicit?.tiles, route.id).toEqual(computed?.tiles);
      expect(explicit?.lengthTiles).toBeCloseTo(computed?.lengthTiles ?? -1, 9);
    }
  });

  it("return null for unknown or endpoint-mismatched segments", () => {
    expect(routeSegmentGeometry(data, segments, "route_nope")).toBeNull();
    const tampered: RouteSegmentData = {
      ...segments,
      segments: segments.segments.map((s) =>
        s.routeId === "route_kaizu_minowa" ? { ...s, toCastleId: "castle_katsurao" } : s,
      ),
    };
    expect(routeSegmentGeometry(data, tampered, "route_kaizu_minowa")).toBeNull();
    expect(validateRouteSegments(data, tampered)).toContain(
      "routeSegment endpoints route_kaizu_minowa",
    );
  });

  it("reject missing, non-road and third-castle segment shapes", () => {
    const missing: RouteSegmentData = {
      ...segments,
      segments: segments.segments.filter((s) => s.routeId !== "route_kaizu_minowa"),
    };
    expect(validateRouteSegments(data, missing)).toContain(
      "routeSegment missing route_kaizu_minowa",
    );

    const throughKatsurao: RouteSegmentData = {
      ...segments,
      segments: segments.segments.map((s) => {
        if (s.routeId !== "route_kaizu_minowa") return s;
        const tiles = s.tiles.map((t) => (t[0] === 23 && t[1] === 49 ? [22, 49] as [number, number] : t));
        return { ...s, tiles };
      }),
    };
    expect(validateRouteSegments(data, throughKatsurao)).toContain(
      "routeSegment via castle_katsurao route_kaizu_minowa",
    );
  });
});
