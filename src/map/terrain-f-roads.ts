// Road tile paths for the Harima candidates on terrain F (AK,
// MAP-123).
//
// MAP-121 proposed seven Settsu/Harima/Tamba/Izumi candidates and
// nine roads (three historical-corridor, six prototype) with tile
// paths undrawn; MAP-122 generated terrain F (237x168, terrain E
// embedded verbatim at offset (32, 0)) with all seven candidates on
// land. This module measures a land path for every road on the F
// grid with the same drawing-effort weights as expansion-roads.ts
// (NOT march days/passability; CJ owns rules), so CJ can
// adopt/reject each connection with sea/lake/river/mountain
// crossings quantified -- in particular whether the Saigoku/Sanyodo
// corridor (Shoryuji->Itami->Hanakuma) stays on land along Osaka
// Bay, whether the Sanindo corridor (Yakami->Kuroi) crosses the
// Tamba mountains, and whether the Izumi link (Takaya->Kishiwada)
// stays clear of the bay. No road tile is added to any map data,
// the runtime does not import this, frozen v16 is untouched.
//
// Node reconciliation: candidates use their MAP-121 F-grid
// projection tiles (all on land per MAP-122, no suggested-land
// substitution needed); anchors use the MAP-121 F-grid tiles
// (Shoryuji on the MAP-119 suggested land tile shifted +32, Iimori
// and Takaya likewise). CJ's placed tiles may differ by a tile.
import { HARIMA_ANCHORS, HARIMA_CANDIDATES, HARIMA_ROADS } from "./expansion-harima";
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import type { TerrainFData } from "./terrain-f";
import type { TileMapData } from "./tile-map";

export interface TerrainFNode {
  name: string;
  tile: TilePoint;
  tileBasis: "candidate" | "anchor";
}

export interface TerrainFLink {
  fromName: string;
  toName: string;
  kind: "historical-corridor" | "prototype";
  note: string;
  candidate: RoadLinkCandidate;
  detourRatio: number;
  /** Forest tiles on the path (drawing density, not a rule). */
  forestTiles: number;
}

/** Existing v3 tile -> F grid: +120 (C west pad 40 + D west pad 32 +
 *  E west pad 16 + F west pad 32), +12 (terrain-B north pad). */
export const V3_TO_F = { dx: 120, dy: 12 } as const;

export function terrainFNodes(): TerrainFNode[] {
  const nodes: TerrainFNode[] = HARIMA_CANDIDATES.map((c) => ({
    name: c.name,
    tile: c.tile,
    tileBasis: "candidate" as const,
  }));
  for (const a of HARIMA_ANCHORS) {
    nodes.push({ name: a.name, tile: { x: a.tile.x, y: a.tile.y }, tileBasis: "anchor" });
  }
  return nodes;
}

/** Measure all nine MAP-121 roads on terrain F. */
export function terrainFLinks(
  f: TerrainFData,
  current: TileMapData,
  nodes: readonly TerrainFNode[] = terrainFNodes(),
): TerrainFLink[] {
  const grid: TileMapData = {
    ...current,
    columns: f.columns,
    rows: f.rows,
    terrainRows: f.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_F.dx, y + V3_TO_F.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const links: TerrainFLink[] = [];
  for (const road of HARIMA_ROADS) {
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
        (t) => f.terrainRows[t.y]?.[t.x] === "F",
      ).length,
    });
  }
  return links;
}

/** True when the nine roads connect every candidate to an anchor. */
export function harimaConnected(links: readonly TerrainFLink[]): boolean {
  const adjacency = new Map<string, Set<string>>();
  for (const l of links) {
    for (const [a, b] of [[l.fromName, l.toName], [l.toName, l.fromName]] as const) {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      adjacency.get(a)?.add(b);
    }
  }
  const anchors = new Set<string>(HARIMA_ANCHORS.map((a) => a.name));
  return HARIMA_CANDIDATES.every((cand) => {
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
