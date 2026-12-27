// Explicit route-segment display geometry (AK map lead, 2026-12-27).
//
// CJ's 2026-12-27 09:15 record keeps the unit marker suppressed on
// route_kaizu_minowa in both directions because the integrated build's
// implicit shortest road-tile path ran through Katsurao. CJ asked for an
// explicit segment shape with endpoint, third-castle-avoidance and
// bidirectional rendering tests before re-integration.
//
// data/route-segments.v1.json therefore pins the ordered road tiles for
// every declared route (fromCastleId -> toCastleId). Reverse travel is the
// exact reverse order, so both directions draw the same road corridor.
// This is display geometry only: it does not define the game route graph,
// travel time, passability, supply or combat, which remain CJ's rules.
import type { TilePoint } from "./march-path";
import type { TileMapData } from "./tile-map";

export interface RouteSegment {
  routeId: string;
  fromCastleId: string;
  toCastleId: string;
  /** Ordered road tiles, fromCastleId tile first, toCastleId tile last. */
  tiles: [number, number][];
  /** Polyline length in tile units (diagonal steps count sqrt(2)). */
  lengthTiles: number;
}

export interface RouteSegmentData {
  /** Only version 1 is valid; validateRouteSegments rejects anything else. */
  schemaVersion: number;
  status: string;
  sourceTileMap: string;
  direction: string;
  segments: RouteSegment[];
}

export type RouteSegmentDirection = "forward" | "reverse";

export interface RouteSegmentGeometry {
  routeId: string;
  direction: RouteSegmentDirection;
  fromCastleId: string;
  toCastleId: string;
  /** Ordered tiles in travel direction. */
  tiles: TilePoint[];
  /** Tile-centre logical-pixel points in travel direction, for rendering. */
  points: { x: number; y: number }[];
  lengthTiles: number;
}

const key = (x: number, y: number) => `${String(x)},${String(y)}`;

function castleTile(d: TileMapData, castleId: string): TilePoint | null {
  const c = d.castles.find((v) => v.id === castleId);
  if (!c) return null;
  return c.tile ?? {
    x: Math.floor(c.position.x / d.tileSize),
    y: Math.floor(c.position.y / d.tileSize),
  };
}

/**
 * Explicit segment geometry for one declared route. Returns null for an
 * unknown route/segment or when the segment endpoints do not match the
 * route declaration, so a stale segment file can never silently draw a
 * corridor between the wrong castles.
 */
export function routeSegmentGeometry(
  d: TileMapData,
  data: RouteSegmentData,
  routeId: string,
  direction: RouteSegmentDirection = "forward",
): RouteSegmentGeometry | null {
  const route = d.routes.find((v) => v.id === routeId);
  const segment = data.segments.find((v) => v.routeId === routeId);
  if (!route || !segment) return null;
  if (segment.fromCastleId !== route.fromCastleId || segment.toCastleId !== route.toCastleId) {
    return null;
  }
  const ordered = direction === "forward" ? segment.tiles : [...segment.tiles].reverse();
  const tiles = ordered.map(([x, y]) => ({ x, y }));
  return {
    routeId,
    direction,
    fromCastleId: direction === "forward" ? route.fromCastleId : route.toCastleId,
    toCastleId: direction === "forward" ? route.toCastleId : route.fromCastleId,
    tiles,
    points: tiles.map((t) => ({
      x: (t.x + 0.5) * d.tileSize,
      y: (t.y + 0.5) * d.tileSize,
    })),
    lengthTiles: segment.lengthTiles,
  };
}

/**
 * Validate the explicit segment file against the tile map: exact coverage
 * of the declared routes, endpoint tiles, 8-direction contiguity without
 * repeats, road-tile membership, no sea/lake tiles, no third castle tile,
 * and a lengthTiles value matching the pinned polyline.
 */
export function validateRouteSegments(d: TileMapData, data: RouteSegmentData): string[] {
  const errors: string[] = [];
  if (data.schemaVersion !== 1) errors.push("routeSegments schemaVersion");
  const routeById = new Map(d.routes.map((r) => [r.id, r]));
  const road = new Set(d.roadTiles.map(([x, y]) => key(x, y)));
  const seen = new Set<string>();

  for (const segment of data.segments) {
    if (seen.has(segment.routeId)) errors.push(`routeSegment dup ${segment.routeId}`);
    seen.add(segment.routeId);
    const route = routeById.get(segment.routeId);
    if (!route) {
      errors.push(`routeSegment unknown ${segment.routeId}`);
      continue;
    }
    if (segment.fromCastleId !== route.fromCastleId || segment.toCastleId !== route.toCastleId) {
      errors.push(`routeSegment endpoints ${segment.routeId}`);
    }
    const fromTile = castleTile(d, route.fromCastleId);
    const toTile = castleTile(d, route.toCastleId);
    const first = segment.tiles[0];
    const last = segment.tiles[segment.tiles.length - 1];
    if (first?.[0] !== fromTile?.x || first?.[1] !== fromTile?.y) {
      errors.push(`routeSegment start tile ${segment.routeId}`);
    }
    if (last?.[0] !== toTile?.x || last?.[1] !== toTile?.y) {
      errors.push(`routeSegment end tile ${segment.routeId}`);
    }

    const tileKeys = new Set<string>();
    let length = 0;
    let prev: [number, number] | undefined;
    segment.tiles.forEach(([x, y], i) => {
      const k = key(x, y);
      if (tileKeys.has(k)) errors.push(`routeSegment repeat ${segment.routeId} ${k}`);
      tileKeys.add(k);
      if (!road.has(k)) errors.push(`routeSegment not road ${segment.routeId} ${k}`);
      const terrain = d.terrainRows[y]?.[x];
      if (terrain === "S" || terrain === "L") {
        errors.push(`routeSegment on ${terrain} ${segment.routeId} ${k}`);
      }
      if (prev) {
        const dx = Math.abs(x - prev[0]);
        const dy = Math.abs(y - prev[1]);
        if (Math.max(dx, dy) !== 1) {
          errors.push(`routeSegment gap ${segment.routeId} ${String(i)}`);
        }
        length += Math.hypot(x - prev[0], y - prev[1]);
      }
      prev = [x, y];
    });
    if (Math.abs(length - segment.lengthTiles) > 1e-9) {
      errors.push(`routeSegment length ${segment.routeId}`);
    }
    for (const castle of d.castles) {
      if (castle.id === route.fromCastleId || castle.id === route.toCastleId) continue;
      const t = castleTile(d, castle.id);
      if (t && tileKeys.has(key(t.x, t.y))) {
        errors.push(`routeSegment via ${castle.id} ${segment.routeId}`);
      }
    }
  }
  for (const route of d.routes) {
    if (!seen.has(route.id)) errors.push(`routeSegment missing ${route.id}`);
  }
  return errors;
}
