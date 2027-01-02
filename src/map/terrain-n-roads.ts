// Road tile paths for the Satsuma/Hyuga/Osumi candidates on
// terrain N (AK, MAP-150).
//
// MAP-148 proposed ten Satsuma/Hyuga/Osumi candidates and twelve
// prototype roads with tile paths undrawn; MAP-149 generated
// terrain N (405x304, terrain M embedded verbatim at offset
// (0, 0)), completing candidate terrain coverage to the southern
// tip of Kyushu. This module measures a land path for every road
// on the N grid with the same drawing-effort weights as
// expansion-roads.ts (NOT march days/passability; CJ owns rules),
// so CJ can adopt/reject each connection with sea/lake/river/
// mountain crossings quantified -- in particular the two long
// Hyuga legs flagged in MAP-148 (Usuki->Matsuo ~24 tiles straight
// and Matsuo->Sadowara ~25, intermediate castles may be wanted)
// and Kouyama->Uchi across Kagoshima Bay, where the land path must
// round the head of the bay. No road tile is added to any map
// data, the runtime does not import this, frozen v16 is untouched.
//
// Node reconciliation: Miyakonojo projects onto a river tile in
// terrain N (MAP-149), so it is measured from the nearest-land
// proposal in TERRAIN_N_SUGGESTED_LAND; the Hitoyoshi anchor is
// likewise measured from its MAP-145 suggested-land tile in
// TERRAIN_M_SUGGESTED_LAND (its projection is a river tile in the
// embedded terrain M). Both are marked tileBasis "suggested-land"
// and neither projection is substituted anywhere else. The other
// nine candidates and two anchors sit on land tiles. CJ's placed
// tiles may differ by a tile.
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import {
  SATSUMA_HYUGA_ANCHORS,
  SATSUMA_HYUGA_CANDIDATES,
  SATSUMA_HYUGA_ROADS,
} from "./expansion-satsuma-hyuga";
import { TERRAIN_M_SUGGESTED_LAND } from "./terrain-m";
import { TERRAIN_N_SUGGESTED_LAND, type TerrainNData } from "./terrain-n";
import type { TileMapData } from "./tile-map";

export interface TerrainNNode {
  name: string;
  tile: TilePoint;
  tileBasis: "candidate" | "anchor" | "suggested-land";
}

export interface TerrainNLink {
  fromName: string;
  toName: string;
  kind: "historical-corridor" | "prototype";
  note: string;
  candidate: RoadLinkCandidate;
  detourRatio: number;
  /** Forest tiles on the path (drawing density, not a rule). */
  forestTiles: number;
}

/** Existing v3 tile -> N grid: same as M (+288, +12), since N
 *  embeds M verbatim at (0, 0) with no west/north padding. */
export const V3_TO_N = { dx: 288, dy: 12 } as const;

export function terrainNNodes(): TerrainNNode[] {
  const suggested = new Map<string, TilePoint>([
    ...TERRAIN_N_SUGGESTED_LAND.map((s) => [s.name, s.suggested] as const),
    ...TERRAIN_M_SUGGESTED_LAND.map((s) => [s.name, s.suggested] as const),
  ]);
  const nodes: TerrainNNode[] = SATSUMA_HYUGA_CANDIDATES.map((c) => {
    const land = suggested.get(c.name);
    return land
      ? { name: c.name, tile: { x: land.x, y: land.y }, tileBasis: "suggested-land" as const }
      : { name: c.name, tile: c.tile, tileBasis: "candidate" as const };
  });
  for (const a of SATSUMA_HYUGA_ANCHORS) {
    const land = suggested.get(a.name);
    nodes.push(
      land
        ? { name: a.name, tile: { x: land.x, y: land.y }, tileBasis: "suggested-land" }
        : { name: a.name, tile: { x: a.tile.x, y: a.tile.y }, tileBasis: "anchor" },
    );
  }
  return nodes;
}

/** Measure all twelve MAP-148 roads on terrain N. */
export function terrainNLinks(
  n: TerrainNData,
  current: TileMapData,
  nodes: readonly TerrainNNode[] = terrainNNodes(),
): TerrainNLink[] {
  const grid: TileMapData = {
    ...current,
    columns: n.columns,
    rows: n.rows,
    terrainRows: n.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_N.dx, y + V3_TO_N.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((node) => [node.name, node]));
  const links: TerrainNLink[] = [];
  for (const road of SATSUMA_HYUGA_ROADS) {
    const from = byName.get(road.from);
    const to = byName.get(road.to);
    if (!from || !to) continue;
    const blocked = new Set(
      nodes
        .filter((node) => node.name !== from.name && node.name !== to.name)
        .map((node) => `${String(node.tile.x)},${String(node.tile.y)}`),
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
        (t) => n.terrainRows[t.y]?.[t.x] === "F",
      ).length,
    });
  }
  return links;
}

/** True when the twelve roads connect every candidate to an anchor. */
export function satsumaHyugaConnected(links: readonly TerrainNLink[]): boolean {
  const adjacency = new Map<string, Set<string>>();
  for (const l of links) {
    for (const [a, b] of [[l.fromName, l.toName], [l.toName, l.fromName]] as const) {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      adjacency.get(a)?.add(b);
    }
  }
  const anchors = new Set<string>(SATSUMA_HYUGA_ANCHORS.map((a) => a.name));
  return SATSUMA_HYUGA_CANDIDATES.every((cand) => {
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

/**
 * Hitoyoshi placement comparison (MAP-151, CJ 2027-01-02 check).
 * Hitoyoshi projects onto a river tile (46,247); MAP-145 proposed
 * the north-bank plain (46,246) as suggested land and noted the
 * south-bank forest (46,249) alternative, the castle being
 * historically on the south bank of the Kuma river. This measures
 * the two MAP-148 legs touching Hitoyoshi (to Okuchi and, via the
 * anchor, to Minamata) from both placements so CJ can choose with
 * numbers. Neither placement is substituted anywhere; the MAP-150
 * links keep using the north-bank suggested tile.
 */
export const HITOYOSHI_PLACEMENTS = {
  northBank: { x: 46, y: 246 },
  southBank: { x: 46, y: 249 },
} as const;

export interface HitoyoshiPlacementLeg {
  placement: "northBank" | "southBank";
  toName: string;
  candidate: RoadLinkCandidate;
  detourRatio: number;
  forestTiles: number;
}

export function hitoyoshiPlacementLegs(
  n: TerrainNData,
  current: TileMapData,
  nodes: readonly TerrainNNode[] = terrainNNodes(),
): HitoyoshiPlacementLeg[] {
  const grid: TileMapData = {
    ...current,
    columns: n.columns,
    rows: n.rows,
    terrainRows: n.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_N.dx, y + V3_TO_N.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((node) => [node.name, node]));
  const legs: HitoyoshiPlacementLeg[] = [];
  for (const placement of ["northBank", "southBank"] as const) {
    const from = HITOYOSHI_PLACEMENTS[placement];
    // Uto-kojo is a terrain-M candidate, not an N node; its tile is
    // the MAP-144 candidate tile, included so the northward leg is
    // compared too (south bank is 3 rows further from Uto).
    const destinations: { name: string; tile: TilePoint }[] = [
      ...["大口城", "水俣城"].flatMap((name) => {
        const node = byName.get(name);
        return node ? [{ name, tile: node.tile }] : [];
      }),
      { name: "宇土古城", tile: { x: 42, y: 227 } },
    ];
    for (const { name: toName, tile: toTile } of destinations) {
      const to = { tile: toTile };
      const blocked = new Set(
        nodes
          .filter((node) => node.name !== "人吉城" && node.name !== toName)
          .map((node) => `${String(node.tile.x)},${String(node.tile.y)}`),
      );
      const candidate = describeLink(grid, from, toName, toName, to.tile, blocked);
      if (!candidate) continue;
      legs.push({
        placement,
        toName,
        candidate,
        detourRatio: candidate.pathLengthTiles / candidate.straightTiles,
        forestTiles: candidate.pathTiles.filter(
          (t) => n.terrainRows[t.y]?.[t.x] === "F",
        ).length,
      });
    }
  }
  return legs;
}

export interface TerrainNLinkRobustness {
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
 * MAP-152: same placed-tile concern as terrains L/M (MAP-143/147),
 * applied to the twelve Satsuma/Hyuga/Osumi prototype roads. CJ's
 * placed tiles may differ from AK's projection by a tile --
 * Miyakonojo and the Hitoyoshi anchor are already measured from
 * suggested-land proposals rather than their river projections, and
 * the Kouyama->Uchi leg rounds the head of Kagoshima Bay, so its
 * land connection must not hinge on one exact endpoint tile. Shift
 * both endpoints by every offset in {-1,0,1}^2 (81 combinations per
 * road) and confirm a land path still exists without crossing
 * sea/lake or a third castle, with bounded detour. Planning data
 * only; no road tile is added to any map data.
 */
export function terrainNLinkRobustness(
  n: TerrainNData,
  current: TileMapData,
  nodes: readonly TerrainNNode[] = terrainNNodes(),
): TerrainNLinkRobustness[] {
  const grid: TileMapData = {
    ...current,
    columns: n.columns,
    rows: n.rows,
    terrainRows: n.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_N.dx, y + V3_TO_N.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((node) => [node.name, node]));
  const results: TerrainNLinkRobustness[] = [];
  for (const road of SATSUMA_HYUGA_ROADS) {
    const from = byName.get(road.from);
    const to = byName.get(road.to);
    if (!from || !to) continue;
    const thirdTiles = new Set(
      nodes
        .filter((node) => node.name !== from.name && node.name !== to.name)
        .map((node) => `${String(node.tile.x)},${String(node.tile.y)}`),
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
            const startCode = n.terrainRows[start.y]?.[start.x];
            const goalCode = n.terrainRows[goal.y]?.[goal.x];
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
                n.terrainRows[t.y]?.[t.x] === "S" ||
                n.terrainRows[t.y]?.[t.x] === "L" ||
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
