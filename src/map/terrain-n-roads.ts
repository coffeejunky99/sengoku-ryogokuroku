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
