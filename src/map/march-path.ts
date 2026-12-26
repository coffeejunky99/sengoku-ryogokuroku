// March path geometry for the map (AK map lead, 2026-12-27).
//
// CJ implemented march route planning over the 10-castle / 13-route graph
// and a synthetic march operation (estimate -> confirm -> clock -> arrival),
// but the unit is not drawn moving on the map yet. This module is the
// map-side groundwork for that animation: it turns a castle pair (or one of
// the 13 routes) into an ordered polyline that follows the actual road
// tiles, and converts a march progress fraction (0..1, supplied by CJ's
// game clock) into a logical-pixel position along that polyline.
//
// Display geometry only: it decides nothing about march duration, speed,
// supply, combat or passability. Those stay with CJ's rules; a progress
// fraction in, a position out. Nothing in the runtime imports this yet and
// the frozen v16 build is untouched.
import type { TileMapData } from "./tile-map";

export interface TilePoint {
  x: number;
  y: number;
}

export interface MarchPath {
  /** Ordered road tiles from the start castle tile to the goal castle tile. */
  tiles: TilePoint[];
  /** Polyline length in tile units (diagonal steps count sqrt(2)). */
  lengthTiles: number;
}

const key = (x: number, y: number) => `${String(x)},${String(y)}`;

function castleTile(d: TileMapData, castleId: string): TilePoint | null {
  const c = d.castles.find((v) => v.id === castleId);
  if (!c) return null;
  return c.tile ?? { x: Math.floor(c.position.x / d.tileSize), y: Math.floor(c.position.y / d.tileSize) };
}

export interface MarchPathOptions {
  /**
   * Block every other castle's tile, so a single road leg never passes
   * through a third castle. CJ's 2026-12-27 05:15 integration had to
   * suppress the unit marker on the Kaizu-Minowa leg (both directions)
   * because the plain shortest road-tile path ran through Katsurao;
   * route legs use this option (see marchPathForRoute) and CJ can pass
   * it for the reverse direction too. Returns null when no avoiding
   * path exists instead of silently routing through a castle.
   */
  avoidIntermediateCastles?: boolean;
}

/**
 * Shortest path over roadTiles (8-direction, matching the connectivity
 * check in validateTileMap) between two castles' tiles. Deterministic:
 * equal-cost candidates resolve by tile key, so the same input always
 * yields the same polyline. Returns null for unknown castles or when no
 * road connection exists; a same-castle march is a single-tile path.
 */
export function marchPathBetween(
  d: TileMapData,
  fromCastleId: string,
  toCastleId: string,
  options: MarchPathOptions = {},
): MarchPath | null {
  const start = castleTile(d, fromCastleId);
  const goal = castleTile(d, toCastleId);
  if (!start || !goal) return null;
  if (start.x === goal.x && start.y === goal.y) return { tiles: [start], lengthTiles: 0 };

  const road = new Set(d.roadTiles.map(([x, y]) => key(x, y)));
  if (options.avoidIntermediateCastles) {
    for (const c of d.castles) {
      if (c.id === fromCastleId || c.id === toCastleId) continue;
      const t = castleTile(d, c.id);
      if (t) road.delete(key(t.x, t.y));
    }
  }
  if (!road.has(key(start.x, start.y)) || !road.has(key(goal.x, goal.y))) return null;

  // Dijkstra over at most a few hundred road tiles; a simple array-based
  // priority selection is plenty and keeps tie-breaking obvious.
  const dist = new Map<string, number>([[key(start.x, start.y), 0]]);
  const prev = new Map<string, string>();
  const settled = new Set<string>();
  const goalKey = key(goal.x, goal.y);

  for (;;) {
    let current: string | null = null;
    let best = Infinity;
    for (const [k, v] of dist) {
      if (settled.has(k)) continue;
      if (v < best || (v === best && current !== null && k < current)) {
        best = v;
        current = k;
      }
    }
    if (current === null) return null;
    if (current === goalKey) break;
    settled.add(current);
    const [cx, cy] = current.split(",").map(Number) as [number, number];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        const nk = key(nx, ny);
        if (!road.has(nk) || settled.has(nk)) continue;
        const step = dx !== 0 && dy !== 0 ? Math.SQRT2 : 1;
        const nd = best + step;
        if (nd < (dist.get(nk) ?? Infinity)) {
          dist.set(nk, nd);
          prev.set(nk, current);
        }
      }
    }
  }

  const tiles: TilePoint[] = [];
  let k: string | undefined = goalKey;
  while (k !== undefined) {
    const [x, y] = k.split(",").map(Number) as [number, number];
    tiles.push({ x, y });
    if (k === key(start.x, start.y)) break;
    k = prev.get(k);
  }
  tiles.reverse();
  return { tiles, lengthTiles: dist.get(goalKey) ?? 0 };
}

/**
 * Road polyline for one of the declared routes, in route direction.
 * A route leg never passes through a third castle's tile; for the
 * reverse direction call marchPathBetween with avoidIntermediateCastles.
 */
export function marchPathForRoute(d: TileMapData, routeId: string): MarchPath | null {
  const r = d.routes.find((v) => v.id === routeId);
  if (!r) return null;
  return marchPathBetween(d, r.fromCastleId, r.toCastleId, { avoidIntermediateCastles: true });
}

/**
 * Logical-pixel position at a march progress fraction along the polyline,
 * interpolated by arc length so the marker moves at constant speed.
 * Progress is clamped to 0..1; tile centres are (tile + 0.5) * tileSize,
 * matching castle positions in the data.
 */
export function marchPositionAt(
  d: TileMapData,
  path: MarchPath,
  progress: number,
): { x: number; y: number } {
  const centre = (t: TilePoint) => ({ x: (t.x + 0.5) * d.tileSize, y: (t.y + 0.5) * d.tileSize });
  const first = path.tiles[0];
  if (!first || path.tiles.length === 1 || path.lengthTiles === 0) {
    return first ? centre(first) : { x: 0, y: 0 };
  }
  const target = Math.min(1, Math.max(0, progress)) * path.lengthTiles;
  let walked = 0;
  let a = first;
  for (const b of path.tiles.slice(1)) {
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (walked + seg >= target) {
      const f = seg === 0 ? 0 : (target - walked) / seg;
      const pa = centre(a);
      const pb = centre(b);
      return { x: pa.x + (pb.x - pa.x) * f, y: pa.y + (pb.y - pa.y) * f };
    }
    walked += seg;
    a = b;
  }
  return centre(a);
}
