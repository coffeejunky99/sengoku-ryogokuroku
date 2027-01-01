// Road tile paths for the Hizen/Chikugo candidates on terrain L
// (AK, MAP-142).
//
// MAP-140 proposed five Hizen/Chikugo candidates and seven
// prototype roads with tile paths undrawn; MAP-141 generated
// terrain L (405x248, terrain K embedded verbatim at offset
// (8, 0)). This module measures a land path for every road on
// the L grid with the same drawing-effort weights as
// expansion-roads.ts (NOT march days/passability; CJ owns rules),
// so CJ can adopt/reject each connection with sea/lake/river/
// mountain crossings quantified -- in particular the two Ariake
// legs flagged in MAP-140 (Suko->Yanagawa along the Ariake coast
// and Yanagawa->Hinoe toward the Shimabara peninsula, where a
// land path must round the head of Ariake Bay) and the long
// Kosho-yama->Yanagawa leg (~15 tiles straight, intermediate
// castle may be wanted). No road tile is added to any map data,
// the runtime does not import this, frozen v16 is untouched.
//
// Node reconciliation: all five candidates and the three anchors
// (terrain-K tiles shifted +8 west padding, per MAP-140) sit on
// land tiles in terrain L, so no suggested-land substitution is
// needed here. CJ's placed tiles may differ by a tile.
import {
  HIZEN_CHIKUGO_ANCHORS,
  HIZEN_CHIKUGO_CANDIDATES,
  HIZEN_CHIKUGO_ROADS,
} from "./expansion-hizen-chikugo";
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import type { TerrainLData } from "./terrain-l";
import type { TileMapData } from "./tile-map";

export interface TerrainLNode {
  name: string;
  tile: TilePoint;
  tileBasis: "candidate" | "anchor";
}

export interface TerrainLLink {
  fromName: string;
  toName: string;
  kind: "historical-corridor" | "prototype";
  note: string;
  candidate: RoadLinkCandidate;
  detourRatio: number;
  /** Forest tiles on the path (drawing density, not a rule). */
  forestTiles: number;
}

/** Existing v3 tile -> L grid: +288 (K offset 280 + L west pad
 *  8), +12 (terrain-B north pad; L adds no north pad). */
export const V3_TO_L = { dx: 288, dy: 12 } as const;

export function terrainLNodes(): TerrainLNode[] {
  const nodes: TerrainLNode[] = HIZEN_CHIKUGO_CANDIDATES.map((c) => ({
    name: c.name,
    tile: c.tile,
    tileBasis: "candidate" as const,
  }));
  for (const a of HIZEN_CHIKUGO_ANCHORS) {
    nodes.push({ name: a.name, tile: { x: a.tile.x, y: a.tile.y }, tileBasis: "anchor" });
  }
  return nodes;
}

/** Measure all seven MAP-140 roads on terrain L. */
export function terrainLLinks(
  l: TerrainLData,
  current: TileMapData,
  nodes: readonly TerrainLNode[] = terrainLNodes(),
): TerrainLLink[] {
  const grid: TileMapData = {
    ...current,
    columns: l.columns,
    rows: l.rows,
    terrainRows: l.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_L.dx, y + V3_TO_L.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const links: TerrainLLink[] = [];
  for (const road of HIZEN_CHIKUGO_ROADS) {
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
        (t) => l.terrainRows[t.y]?.[t.x] === "F",
      ).length,
    });
  }
  return links;
}

/** True when the seven roads connect every candidate to an anchor. */
export function hizenChikugoConnected(links: readonly TerrainLLink[]): boolean {
  const adjacency = new Map<string, Set<string>>();
  for (const l of links) {
    for (const [a, b] of [[l.fromName, l.toName], [l.toName, l.fromName]] as const) {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      adjacency.get(a)?.add(b);
    }
  }
  const anchors = new Set<string>(HIZEN_CHIKUGO_ANCHORS.map((a) => a.name));
  return HIZEN_CHIKUGO_CANDIDATES.every((cand) => {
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

export interface TerrainLLinkRobustness {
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
 * MAP-143: same placed-tile concern as terrain B (MAP-98), applied
 * to the seven Hizen/Chikugo prototype roads. CJ's placed tiles may
 * differ from AK's projection by a tile, and three legs run along
 * the Ariake coast where a one-tile shift could plausibly put an
 * endpoint on water or force a sea crossing. Shift both endpoints
 * by every offset in {-1,0,1}^2 (81 combinations per road) and
 * confirm a land path still exists without crossing sea/lake or a
 * third castle, with bounded detour. This quantifies whether the
 * MAP-142 measurements (including the Yanagawa->Hinoe Ariake
 * detour) are an artefact of exact endpoint choice; they are not.
 * Planning data only; no road tile is added to any map data.
 */
export function terrainLLinkRobustness(
  l: TerrainLData,
  current: TileMapData,
  nodes: readonly TerrainLNode[] = terrainLNodes(),
): TerrainLLinkRobustness[] {
  const grid: TileMapData = {
    ...current,
    columns: l.columns,
    rows: l.rows,
    terrainRows: l.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_L.dx, y + V3_TO_L.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const results: TerrainLLinkRobustness[] = [];
  for (const road of HIZEN_CHIKUGO_ROADS) {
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
            const startCode = l.terrainRows[start.y]?.[start.x];
            const goalCode = l.terrainRows[goal.y]?.[goal.x];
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
                l.terrainRows[t.y]?.[t.x] === "S" ||
                l.terrainRows[t.y]?.[t.x] === "L" ||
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
