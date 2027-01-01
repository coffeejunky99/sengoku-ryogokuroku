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
