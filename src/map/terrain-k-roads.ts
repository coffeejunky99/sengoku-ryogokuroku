// Road tile paths for the northern-Kyushu (Buzen/Chikuzen)
// candidates on terrain K (AK, MAP-139).
//
// MAP-137 proposed seven northern-Kyushu candidates and eight
// prototype roads with tile paths undrawn; MAP-138 generated
// terrain K (397x208, terrain J embedded verbatim at offset
// (32, 0)). This module measures a land path for every road on
// the K grid with the same drawing-effort weights as
// expansion-roads.ts (NOT march days/passability; CJ owns rules),
// so CJ can adopt/reject each connection with sea/lake/river/
// mountain crossings quantified -- in particular the Kanmon
// crossing (Kushizaki anchor (45,170) forest to Moji (45,171)
// plain are adjacent land tiles at this scale, so the strait is
// not represented by a sea tile and the pair-or-single node
// decision from MAP-137 stays with CJ), the long coastal leg
// Umagatake->Tachibanayama (~17 tiles straight, intermediate
// castle may be wanted), and the mountain legs into Nagaiwa,
// Homan and Kosho-yama. No road tile is added to any map data,
// the runtime does not import this, frozen v16 is untouched.
//
// Node reconciliation: all seven candidates and the Kushizaki
// anchor (MAP-135 suggested land tile shifted +32 west) sit on
// land tiles in terrain K, so no suggested-land substitution is
// needed here. CJ's placed tiles may differ by a tile.
import {
  KYUSHU_NORTH_ANCHORS,
  KYUSHU_NORTH_CANDIDATES,
  KYUSHU_NORTH_ROADS,
} from "./expansion-kyushu-north";
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import type { TerrainKData } from "./terrain-k";
import type { TileMapData } from "./tile-map";

export interface TerrainKNode {
  name: string;
  tile: TilePoint;
  tileBasis: "candidate" | "anchor";
}

export interface TerrainKLink {
  fromName: string;
  toName: string;
  kind: "historical-corridor" | "prototype";
  note: string;
  candidate: RoadLinkCandidate;
  detourRatio: number;
  /** Forest tiles on the path (drawing density, not a rule). */
  forestTiles: number;
}

/** Existing v3 tile -> K grid: +280 (J offset 248 + K west pad
 *  32), +12 (terrain-B north pad; K adds no north pad). */
export const V3_TO_K = { dx: 280, dy: 12 } as const;

export function terrainKNodes(): TerrainKNode[] {
  const nodes: TerrainKNode[] = KYUSHU_NORTH_CANDIDATES.map((c) => ({
    name: c.name,
    tile: c.tile,
    tileBasis: "candidate" as const,
  }));
  for (const a of KYUSHU_NORTH_ANCHORS) {
    nodes.push({ name: a.name, tile: { x: a.tile.x, y: a.tile.y }, tileBasis: "anchor" });
  }
  return nodes;
}

/** Measure all eight MAP-137 roads on terrain K. */
export function terrainKLinks(
  k: TerrainKData,
  current: TileMapData,
  nodes: readonly TerrainKNode[] = terrainKNodes(),
): TerrainKLink[] {
  const grid: TileMapData = {
    ...current,
    columns: k.columns,
    rows: k.rows,
    terrainRows: k.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_K.dx, y + V3_TO_K.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const links: TerrainKLink[] = [];
  for (const road of KYUSHU_NORTH_ROADS) {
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
        (t) => k.terrainRows[t.y]?.[t.x] === "F",
      ).length,
    });
  }
  return links;
}

/** True when the eight roads connect every candidate to the anchor. */
export function kyushuNorthConnected(links: readonly TerrainKLink[]): boolean {
  const adjacency = new Map<string, Set<string>>();
  for (const l of links) {
    for (const [a, b] of [[l.fromName, l.toName], [l.toName, l.fromName]] as const) {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      adjacency.get(a)?.add(b);
    }
  }
  const anchors = new Set<string>(KYUSHU_NORTH_ANCHORS.map((a) => a.name));
  return KYUSHU_NORTH_CANDIDATES.every((cand) => {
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
