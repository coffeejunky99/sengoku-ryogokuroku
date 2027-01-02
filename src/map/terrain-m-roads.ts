// Road tile paths for the Higo/Bungo candidates on terrain M
// (AK, MAP-146).
//
// MAP-144 proposed eight Higo/Bungo candidates and nine prototype
// roads with tile paths undrawn; MAP-145 generated terrain M
// (405x272, terrain L embedded verbatim at offset (0, 0)). This
// module measures a land path for every road on the M grid with
// the same drawing-effort weights as expansion-roads.ts (NOT march
// days/passability; CJ owns rules), so CJ can adopt/reject each
// connection with sea/lake/river/mountain crossings quantified --
// in particular the two long legs flagged in MAP-144 (Uto->
// Hitoyoshi ~20 tiles straight and Kumamoto->Oka ~26, intermediate
// castles may be wanted) and Hinoe->Shiki toward Amakusa, where a
// land path exists at this tile scale but only by rounding Ariake
// Bay and the Shimabara/Kumamoto coast (detour ~8.6), so the
// sea-crossing/drop decision flagged in MAP-144 stands. No road
// tile is added to any map data, the runtime does not import
// this, frozen v16 is untouched.
//
// Node reconciliation: Hitoyoshi and Oka project onto river tiles
// in terrain M (MAP-145), so they are measured from the
// nearest-land proposals in TERRAIN_M_SUGGESTED_LAND and marked
// tileBasis "suggested-land"; the projection is not substituted
// anywhere else. The other six candidates and the three anchors
// sit on land tiles. CJ's placed tiles may differ by a tile.
import {
  HIGO_BUNGO_ANCHORS,
  HIGO_BUNGO_CANDIDATES,
  HIGO_BUNGO_ROADS,
} from "./expansion-higo-bungo";
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import { TERRAIN_M_SUGGESTED_LAND, type TerrainMData } from "./terrain-m";
import type { TileMapData } from "./tile-map";

export interface TerrainMNode {
  name: string;
  tile: TilePoint;
  tileBasis: "candidate" | "anchor" | "suggested-land";
}

export interface TerrainMLink {
  fromName: string;
  toName: string;
  kind: "historical-corridor" | "prototype";
  note: string;
  candidate: RoadLinkCandidate;
  detourRatio: number;
  /** Forest tiles on the path (drawing density, not a rule). */
  forestTiles: number;
}

/** Existing v3 tile -> M grid: same as L (+288, +12), since M
 *  embeds L verbatim at (0, 0) with no west/north padding. */
export const V3_TO_M = { dx: 288, dy: 12 } as const;

export function terrainMNodes(): TerrainMNode[] {
  const suggested = new Map<string, TilePoint>(
    TERRAIN_M_SUGGESTED_LAND.map((s) => [s.name, s.suggested]),
  );
  const nodes: TerrainMNode[] = HIGO_BUNGO_CANDIDATES.map((c) => {
    const land = suggested.get(c.name);
    return land
      ? { name: c.name, tile: { x: land.x, y: land.y }, tileBasis: "suggested-land" as const }
      : { name: c.name, tile: c.tile, tileBasis: "candidate" as const };
  });
  for (const a of HIGO_BUNGO_ANCHORS) {
    nodes.push({ name: a.name, tile: { x: a.tile.x, y: a.tile.y }, tileBasis: "anchor" });
  }
  return nodes;
}

/** Measure all nine MAP-144 roads on terrain M. */
export function terrainMLinks(
  m: TerrainMData,
  current: TileMapData,
  nodes: readonly TerrainMNode[] = terrainMNodes(),
): TerrainMLink[] {
  const grid: TileMapData = {
    ...current,
    columns: m.columns,
    rows: m.rows,
    terrainRows: m.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_M.dx, y + V3_TO_M.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const links: TerrainMLink[] = [];
  for (const road of HIGO_BUNGO_ROADS) {
    const from = byName.get(road.from);
    const to = byName.get(road.to);
    if (!from || !to) continue;
    const blocked = new Set(
      nodes
        .filter((n) => n.name !== from.name && n.name !== to.name)
        .map((n) => `${String(n.tile.x)},${String(n.tile.y)}`),
    );
    const candidate = describeLink(grid, from.tile, to.name, to.name, to.tile, blocked);
    if (!candidate) continue;
    links.push({
      fromName: from.name,
      toName: to.name,
      kind: road.kind,
      note: road.note,
      candidate,
      detourRatio: candidate.pathLengthTiles / candidate.straightTiles,
      forestTiles: candidate.pathTiles.filter(
        (t) => m.terrainRows[t.y]?.[t.x] === "F",
      ).length,
    });
  }
  return links;
}

/** True when the nine roads connect every candidate to an anchor. */
export function higoBungoConnected(links: readonly TerrainMLink[]): boolean {
  const adjacency = new Map<string, Set<string>>();
  for (const l of links) {
    for (const [a, b] of [[l.fromName, l.toName], [l.toName, l.fromName]] as const) {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      adjacency.get(a)?.add(b);
    }
  }
  const anchors = new Set<string>(HIGO_BUNGO_ANCHORS.map((a) => a.name));
  return HIGO_BUNGO_CANDIDATES.every((cand) => {
    const seen = new Set([cand.name]);
    const queue = [cand.name];
    while (queue.length) {
      const cur = queue.pop();
      if (cur === undefined) break;
      for (const next of adjacency.get(cur) ?? []) {
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    return [...seen].some((x) => anchors.has(x));
  });
}

export interface TerrainMLinkRobustness {
  fromName: string;
  toName: string;
  /** Endpoint offset combinations tried (both endpoints, -1..1 each). */
  combinations: number;
  /** Combinations where a shifted endpoint lands on sea/lake or a
   * third castle's tile, i.e. not a plausible placed tile. */
  implausiblePlacements: number;
  /** Plausible combinations with a land path found. */
  pathsFound: number;
  /** Plausible combinations whose path crosses sea/lake or a third
   * castle tile (must stay 0 for CJ route acceptance). */
  crossings: number;
  minPathTiles: number;
  maxPathTiles: number;
  maxDetourRatio: number;
  maxRiverTiles: number;
  maxMountainTiles: number;
}

/**
 * MAP-147: same placed-tile concern as terrain L (MAP-143), applied
 * to the nine Higo/Bungo prototype roads. CJ's placed tiles may
 * differ from AK's projection by a tile -- Hitoyoshi and Oka are
 * already measured from suggested-land proposals rather than their
 * river projections, and the Hinoe->Shiki Amakusa leg's huge land
 * detour must be shown to be geography, not endpoint choice. Shift
 * both endpoints by every offset in {-1,0,1}^2 (81 combinations per
 * road) and confirm a land path still exists without crossing
 * sea/lake or a third castle, with bounded detour. Planning data
 * only; no road tile is added to any map data.
 */
export function terrainMLinkRobustness(
  m: TerrainMData,
  current: TileMapData,
  nodes: readonly TerrainMNode[] = terrainMNodes(),
): TerrainMLinkRobustness[] {
  const grid: TileMapData = {
    ...current,
    columns: m.columns,
    rows: m.rows,
    terrainRows: m.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_M.dx, y + V3_TO_M.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const results: TerrainMLinkRobustness[] = [];
  for (const road of HIGO_BUNGO_ROADS) {
    const from = byName.get(road.from);
    const to = byName.get(road.to);
    if (!from || !to) continue;
    const thirdTiles = new Set(
      nodes
        .filter((n) => n.name !== from.name && n.name !== to.name)
        .map((n) => `${String(n.tile.x)},${String(n.tile.y)}`),
    );
    let combinations = 0;
    let implausible = 0;
    let found = 0;
    let crossings = 0;
    let minPath = Infinity;
    let maxPath = 0;
    let maxDetour = 0;
    let maxRiver = 0;
    let maxMountain = 0;
    for (let fdy = -1; fdy <= 1; fdy++) {
      for (let fdx = -1; fdx <= 1; fdx++) {
        for (let tdy = -1; tdy <= 1; tdy++) {
          for (let tdx = -1; tdx <= 1; tdx++) {
            combinations++;
            const start = { x: from.tile.x + fdx, y: from.tile.y + fdy };
            const goal = { x: to.tile.x + tdx, y: to.tile.y + tdy };
            const startCode = m.terrainRows[start.y]?.[start.x];
            const goalCode = m.terrainRows[goal.y]?.[goal.x];
            if (
              startCode === undefined ||
              goalCode === undefined ||
              startCode === "S" ||
              startCode === "L" ||
              goalCode === "S" ||
              goalCode === "L" ||
              thirdTiles.has(`${String(start.x)},${String(start.y)}`) ||
              thirdTiles.has(`${String(goal.x)},${String(goal.y)}`)
            ) {
              implausible++;
              continue;
            }
            const candidate = describeLink(grid, start, to.name, to.name, goal, thirdTiles);
            if (!candidate) continue;
            found++;
            const crosses = candidate.pathTiles.some(
              (t, i) =>
                m.terrainRows[t.y]?.[t.x] === "S" ||
                m.terrainRows[t.y]?.[t.x] === "L" ||
                (i > 0 &&
                  i < candidate.pathTiles.length - 1 &&
                  thirdTiles.has(`${String(t.x)},${String(t.y)}`)),
            );
            if (crosses) crossings++;
            minPath = Math.min(minPath, candidate.pathLengthTiles);
            maxPath = Math.max(maxPath, candidate.pathLengthTiles);
            maxDetour = Math.max(
              maxDetour,
              candidate.pathLengthTiles / candidate.straightTiles,
            );
            maxRiver = Math.max(maxRiver, candidate.riverTiles);
            maxMountain = Math.max(maxMountain, candidate.mountainTiles);
          }
        }
      }
    }
    results.push({
      fromName: from.name,
      toName: to.name,
      combinations,
      implausiblePlacements: implausible,
      pathsFound: found,
      crossings,
      minPathTiles: minPath,
      maxPathTiles: maxPath,
      maxDetourRatio: maxDetour,
      maxRiverTiles: maxRiver,
      maxMountainTiles: maxMountain,
    });
  }
  return results;
}
