// Road tile paths for the Bizen/Mimasaka/Tajima candidates on
// terrain G (AK, MAP-126).
//
// MAP-124 proposed six Bizen/Mimasaka/Tajima candidates and nine
// roads (two historical-corridor, seven prototype) with tile paths
// undrawn; MAP-125 generated terrain G (269x168, terrain F embedded
// verbatim at offset (32, 0)) with all six candidates on land. This
// module measures a land path for every road on the G grid with the
// same drawing-effort weights as expansion-roads.ts (NOT march
// days/passability; CJ owns rules), so CJ can adopt/reject each
// connection with sea/lake/river/mountain crossings quantified -- in
// particular whether the Sanyodo corridor (Himeji->Tenjinyama)
// stays on land, whether the Bizen plain links (Kanagawa->Okayama)
// cross the Asahi river tiles, and whether the Sanindo corridor
// (Kuroi->Takeda) crosses the Tamba/Tajima mountains. No road tile
// is added to any map data, the runtime does not import this,
// frozen v16 is untouched.
//
// Node reconciliation: candidates use their MAP-124 G-grid
// projection tiles (all on land per MAP-125, no suggested-land
// substitution needed); anchors use the MAP-124 G-grid tiles
// (Himeji and Kuroi shifted +32 from terrain F). CJ's placed tiles
// may differ by a tile.
import { BIZEN_ANCHORS, BIZEN_CANDIDATES, BIZEN_ROADS } from "./expansion-bizen";
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import type { TerrainGData } from "./terrain-g";
import type { TileMapData } from "./tile-map";

export interface TerrainGNode {
  name: string;
  tile: TilePoint;
  tileBasis: "candidate" | "anchor";
}

export interface TerrainGLink {
  fromName: string;
  toName: string;
  kind: "historical-corridor" | "prototype";
  note: string;
  candidate: RoadLinkCandidate;
  detourRatio: number;
  /** Forest tiles on the path (drawing density, not a rule). */
  forestTiles: number;
}

/** Existing v3 tile -> G grid: +152 (C west pad 40 + D west pad 32 +
 *  E west pad 16 + F west pad 32 + G west pad 32), +12 (terrain-B
 *  north pad). */
export const V3_TO_G = { dx: 152, dy: 12 } as const;

export function terrainGNodes(): TerrainGNode[] {
  const nodes: TerrainGNode[] = BIZEN_CANDIDATES.map((c) => ({
    name: c.name,
    tile: c.tile,
    tileBasis: "candidate" as const,
  }));
  for (const a of BIZEN_ANCHORS) {
    nodes.push({ name: a.name, tile: { x: a.tile.x, y: a.tile.y }, tileBasis: "anchor" });
  }
  return nodes;
}

/** Measure all nine MAP-124 roads on terrain G. */
export function terrainGLinks(
  g: TerrainGData,
  current: TileMapData,
  nodes: readonly TerrainGNode[] = terrainGNodes(),
): TerrainGLink[] {
  const grid: TileMapData = {
    ...current,
    columns: g.columns,
    rows: g.rows,
    terrainRows: g.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_G.dx, y + V3_TO_G.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const links: TerrainGLink[] = [];
  for (const road of BIZEN_ROADS) {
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
        (t) => g.terrainRows[t.y]?.[t.x] === "F",
      ).length,
    });
  }
  return links;
}

/** True when the nine roads connect every candidate to an anchor. */
export function bizenConnected(links: readonly TerrainGLink[]): boolean {
  const adjacency = new Map<string, Set<string>>();
  for (const l of links) {
    for (const [a, b] of [[l.fromName, l.toName], [l.toName, l.fromName]] as const) {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      adjacency.get(a)?.add(b);
    }
  }
  const anchors = new Set<string>(BIZEN_ANCHORS.map((a) => a.name));
  return BIZEN_CANDIDATES.every((cand) => {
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
