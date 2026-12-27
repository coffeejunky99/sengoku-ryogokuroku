// Road-connection candidates for the ready stage-1 castles (AK, 2026-12-27).
//
// MAP-86 marked five castles "ready" (era fits, kamon confirmed, clean
// placement): Kawagoe, Utsunomiya, Yuki, Oshi, Komoro. Before CJ decides
// the expansion order, this module measures how each would join the
// existing 10-castle / 13-route road network on the current tiles:
//   - the shortest land path to the two nearest existing castles,
//   - the shortest land path to the nearest other ready castle
//     (an eastern trunk Yuki-Utsunomiya may beat two long spurs),
//   - the spur to the nearest existing road tile.
// Paths are drawing-effort estimates only: terrain weights below rank
// candidate corridors, they are NOT march days, passability or any game
// rule (CJ owns those), and no road tile is added to the map data.
// Sea/lake tiles are impassable; river tiles are crossable but costly
// (a bridge drawing); paths never pass through a third castle's tile.
// Nothing in the runtime imports this yet; frozen v16 is untouched.
import type { ExpansionCandidate } from "./expansion";
import type { CastleReadiness } from "./expansion-readiness";
import type { TerrainCode, TileMapData } from "./tile-map";

export interface TilePoint {
  x: number;
  y: number;
}

/** Corridor-ranking weights (drawing effort), not game movement costs. */
const TERRAIN_WEIGHT: Record<TerrainCode, number> = {
  ".": 1,
  F: 1.3,
  M: 2.2,
  R: 2.8,
  L: Infinity,
  S: Infinity,
};
/** Reusing an existing road tile is cheaper than drawing a new one. */
const EXISTING_ROAD_FACTOR = 0.5;

export interface RoadLinkCandidate {
  /** Existing castle id, ready castle id, or "road-tile" for the spur. */
  targetId: string;
  targetName: string;
  targetTile: TilePoint;
  /** Straight-line tile distance between the two castle tiles. */
  straightTiles: number;
  /** Ordered land path from the ready castle tile to the target tile. */
  pathTiles: TilePoint[];
  /** Path length in tile units (diagonal steps count sqrt(2)). */
  pathLengthTiles: number;
  /** Path tiles that are not already road tiles (new drawing needed). */
  newRoadTiles: number;
  /** River / mountain tiles on the path (bridge / pass drawings). */
  riverTiles: number;
  mountainTiles: number;
}

export interface ReadyCastleRoads {
  castleId: string;
  name: string;
  tile: TilePoint;
  /** Two nearest existing castles by land-path length. */
  toExisting: RoadLinkCandidate[];
  /** Nearest other ready castle by land-path length, if any. */
  toReadyPeer: RoadLinkCandidate | null;
  /** Spur to the nearest existing road tile. */
  roadSpur: RoadLinkCandidate | null;
}

const key = (x: number, y: number) => `${String(x)},${String(y)}`;

function landPath(
  d: TileMapData,
  start: TilePoint,
  goal: TilePoint,
  blocked: ReadonlySet<string>,
): TilePoint[] | null {
  const road = new Set(d.roadTiles.map(([x, y]) => key(x, y)));
  const dist = new Map<string, number>([[key(start.x, start.y), 0]]);
  const prev = new Map<string, string>();
  const settled = new Set<string>();
  const goalKey = key(goal.x, goal.y);
  // Binary heap of [cost, tileKey]; key order breaks ties deterministically.
  const heap: [number, string][] = [[0, key(start.x, start.y)]];
  const heapPush = (item: [number, string]) => {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      const p = heap[parent];
      const c = heap[i];
      if (!p || !c || p[0] < c[0] || (p[0] === c[0] && p[1] <= c[1])) break;
      heap[parent] = c;
      heap[i] = p;
      i = parent;
    }
  };
  const heapPop = (): [number, string] | undefined => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length && last) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        const at = (j: number) => heap[j];
        const less = (a: [number, string], b: [number, string]) =>
          a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
        const lm = at(l);
        const mm = at(m);
        if (lm && mm && less(lm, mm)) m = l;
        const rm = at(r);
        const m2 = at(m);
        if (rm && m2 && less(rm, m2)) m = r;
        if (m === i) break;
        const a = heap[m];
        const b = heap[i];
        if (!a || !b) break;
        heap[m] = b;
        heap[i] = a;
        i = m;
      }
    }
    return top;
  };
  for (;;) {
    const popped = heapPop();
    if (!popped) return null;
    const [best, current] = popped;
    if (settled.has(current)) continue;
    if (current === goalKey) break;
    settled.add(current);
    const [cx, cy] = current.split(",").map(Number) as [number, number];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= d.columns || ny >= d.rows) continue;
        const nk = key(nx, ny);
        if (settled.has(nk) || blocked.has(nk)) continue;
        const terrain = (d.terrainRows[ny]?.[nx] ?? "S") as TerrainCode;
        const weight = TERRAIN_WEIGHT[terrain];
        if (!isFinite(weight)) continue;
        const step =
          Math.hypot(dx, dy) * weight * (road.has(nk) ? EXISTING_ROAD_FACTOR : 1);
        const nd = best + step;
        if (nd < (dist.get(nk) ?? Infinity)) {
          dist.set(nk, nd);
          prev.set(nk, current);
          heapPush([nd, nk]);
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
  return tiles.reverse();
}

/** Shared with expansion-notes.ts: one corridor candidate between tiles. */
export function describeLink(
  d: TileMapData,
  from: TilePoint,
  targetId: string,
  targetName: string,
  targetTile: TilePoint,
  blocked: ReadonlySet<string>,
): RoadLinkCandidate | null {
  const pathTiles = landPath(d, from, targetTile, blocked);
  if (!pathTiles) return null;
  const road = new Set(d.roadTiles.map(([x, y]) => key(x, y)));
  let pathLengthTiles = 0;
  for (let i = 1; i < pathTiles.length; i++) {
    const a = pathTiles[i - 1];
    const b = pathTiles[i];
    if (a && b) pathLengthTiles += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const terrainAt = (t: TilePoint) => d.terrainRows[t.y]?.[t.x];
  return {
    targetId,
    targetName,
    targetTile,
    straightTiles: Math.hypot(targetTile.x - from.x, targetTile.y - from.y),
    pathTiles,
    pathLengthTiles,
    newRoadTiles: pathTiles.filter((t) => !road.has(key(t.x, t.y))).length,
    riverTiles: pathTiles.filter((t) => terrainAt(t) === "R").length,
    mountainTiles: pathTiles.filter((t) => terrainAt(t) === "M").length,
  };
}

/**
 * Road-connection candidates for every "ready" castle. `plan` supplies
 * the projected tiles; existing castle tiles come from the tile map.
 */
export function readyCastleRoads(
  d: TileMapData,
  plan: readonly ExpansionCandidate[],
  readiness: readonly CastleReadiness[],
): ReadyCastleRoads[] {
  const planById = new Map(plan.map((c) => [c.castleId, c]));
  const ready = readiness.filter((r) => r.tier === "ready");
  const existing = d.castles.map((c) => ({
    id: c.id,
    name: c.name,
    tile: c.tile ?? {
      x: Math.floor(c.position.x / d.tileSize),
      y: Math.floor(c.position.y / d.tileSize),
    },
  }));
  const readyTiles = ready
    .map((r) => {
      const c = planById.get(r.verification.castleId);
      return c ? { id: c.castleId, name: c.name, tile: c.tile } : null;
    })
    .filter((v): v is { id: string; name: string; tile: TilePoint } => v !== null);
  const allCastleTiles = [...existing, ...readyTiles];

  return readyTiles.map((self) => {
    // A corridor must not run through a third castle; endpoints exempt.
    const blockedFor = (targetTile: TilePoint) =>
      new Set(
        allCastleTiles
          .filter(
            (c) =>
              !(c.tile.x === self.tile.x && c.tile.y === self.tile.y) &&
              !(c.tile.x === targetTile.x && c.tile.y === targetTile.y),
          )
          .map((c) => key(c.tile.x, c.tile.y)),
      );
    const linksTo = (targets: typeof existing) =>
      targets
        .map((t) => describeLink(d, self.tile, t.id, t.name, t.tile, blockedFor(t.tile)))
        .filter((v): v is RoadLinkCandidate => v !== null)
        .sort((a, b) => a.pathLengthTiles - b.pathLengthTiles);
    const nearestRoadTile = d.roadTiles
      .map(([x, y]) => ({ x, y }))
      .sort(
        (a, b) =>
          Math.hypot(a.x - self.tile.x, a.y - self.tile.y) -
          Math.hypot(b.x - self.tile.x, b.y - self.tile.y),
      )[0];
    return {
      castleId: self.id,
      name: self.name,
      tile: self.tile,
      toExisting: linksTo(existing).slice(0, 2),
      toReadyPeer: linksTo(readyTiles.filter((t) => t.id !== self.id))[0] ?? null,
      roadSpur: nearestRoadTile
        ? describeLink(
            d,
            self.tile,
            "road-tile",
            "最寄り街道タイル",
            nearestRoadTile,
            blockedFor(nearestRoadTile),
          )
        : null,
    };
  });
}
