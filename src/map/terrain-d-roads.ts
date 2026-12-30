// Road tile paths for the Mino/Omi candidates on terrain D (AK,
// MAP-117).
//
// MAP-115 proposed six Mino/Omi candidates and seven roads (two
// historical-corridor, five prototype) with tile paths undrawn;
// MAP-116 generated terrain D (189x152, Lake Biwa as lake tiles).
// This module measures a land path for every road on the D grid with
// the same drawing-effort weights as expansion-roads.ts (NOT march
// days/passability; CJ owns rules), so CJ can adopt/reject each
// connection with sea/lake/river/mountain crossings quantified -- in
// particular whether Kannonji->Sakamoto stays on land around Lake
// Biwa instead of crossing it, and whether Ogaki->Kannonji threads
// the Sekigahara gap. No road tile is added to any map data, the
// runtime does not import this, frozen v16 is untouched.
//
// Node reconciliation: anchors use the MAP-115 D-grid tiles
// (Gifu/Inuyama/Okazaki, terrain-C tiles shifted +32); candidates use
// their projection tiles except Naegi, whose projection (69,103) is a
// river tile, so the MAP-116 suggested land tile (69,102) forest is
// used and flagged. CJ's placed tiles may differ by a tile.
import { MINO_OMI_ANCHORS, MINO_OMI_CANDIDATES, MINO_OMI_ROADS } from "./expansion-mino-omi";
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import { NAEGI_SUGGESTED_TILE, type TerrainDData } from "./terrain-d";
import type { TileMapData } from "./tile-map";

export interface TerrainDNode {
  name: string;
  tile: TilePoint;
  tileBasis: "candidate" | "anchor" | "projected-suggested-land";
}

export interface TerrainDLink {
  fromName: string;
  toName: string;
  kind: "historical-corridor" | "prototype";
  note: string;
  candidate: RoadLinkCandidate;
  detourRatio: number;
  /** Forest tiles on the path (drawing density, not a rule). */
  forestTiles: number;
}

/** Existing v3 tile -> D grid: +72 (C west pad 40 + D west pad 32),
 *  +12 (terrain-B north pad). */
export const V3_TO_D = { dx: 72, dy: 12 } as const;

export function terrainDNodes(): TerrainDNode[] {
  const nodes: TerrainDNode[] = MINO_OMI_CANDIDATES.map((c) =>
    c.name === "苗木城"
      ? { name: c.name, tile: { ...NAEGI_SUGGESTED_TILE }, tileBasis: "projected-suggested-land" as const }
      : { name: c.name, tile: c.tile, tileBasis: "candidate" as const },
  );
  for (const a of MINO_OMI_ANCHORS) {
    nodes.push({ name: a.name, tile: { x: a.tile.x, y: a.tile.y }, tileBasis: "anchor" });
  }
  return nodes;
}

/** Measure all seven MAP-115 roads on terrain D. */
export function terrainDLinks(
  d: TerrainDData,
  current: TileMapData,
  nodes: readonly TerrainDNode[] = terrainDNodes(),
): TerrainDLink[] {
  const grid: TileMapData = {
    ...current,
    columns: d.columns,
    rows: d.rows,
    terrainRows: d.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_D.dx, y + V3_TO_D.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const links: TerrainDLink[] = [];
  for (const road of MINO_OMI_ROADS) {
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
        (t) => d.terrainRows[t.y]?.[t.x] === "F",
      ).length,
    });
  }
  return links;
}

/** True when the seven roads connect every candidate to an anchor. */
export function minoOmiConnected(links: readonly TerrainDLink[]): boolean {
  const adjacency = new Map<string, Set<string>>();
  for (const l of links) {
    for (const [a, b] of [[l.fromName, l.toName], [l.toName, l.fromName]] as const) {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      adjacency.get(a)?.add(b);
    }
  }
  const anchors = new Set<string>(MINO_OMI_ANCHORS.map((a) => a.name));
  return MINO_OMI_CANDIDATES.every((cand) => {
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
