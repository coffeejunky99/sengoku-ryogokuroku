// Road tile paths for the Bitchu/Bingo/Inaba candidates on
// terrain H (AK, MAP-129).
//
// MAP-127 proposed six Bitchu/Bingo/Inaba candidates and nine
// roads (four historical-corridor, five prototype) with tile paths
// undrawn; MAP-128 generated terrain H (301x168, terrain G embedded
// verbatim at offset (32, 0)). This module measures a land path for
// every road on the H grid with the same drawing-effort weights as
// expansion-roads.ts (NOT march days/passability; CJ owns rules),
// so CJ can adopt/reject each connection with sea/lake/river/
// mountain crossings quantified -- in particular whether the
// Sanyodo corridor (Okayama->Sarukake->Kannabe->Mihara) stays on
// land along the Seto Inland Sea coast, whether the Sanindo
// corridor (Konosumiyama->Tottori) crosses the Tajima/Inaba
// mountains, and whether Wakasa-Onigajo shortens the MAP-126
// Kakuzan->Takeda outlier as intended. No road tile is added to
// any map data, the runtime does not import this, frozen v16 is
// untouched.
//
// Node reconciliation: Bitchu-Matsuyama's projection (44,134) is a
// river tile (Takahashi river), so the MAP-128 suggested land
// tile (45,134) forest is used for measurement and flagged
// "projected-suggested-land" (same handling as Shoryuji in
// MAP-120); the candidate data itself is not substituted. Other
// candidates and anchors use their MAP-127 H-grid tiles. CJ's
// placed tiles may differ by a tile.
import { BITCHU_ANCHORS, BITCHU_CANDIDATES, BITCHU_ROADS } from "./expansion-bitchu";
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import { BITCHU_MATSUYAMA_SUGGESTED_TILE, type TerrainHData } from "./terrain-h";
import type { TileMapData } from "./tile-map";

export interface TerrainHNode {
  name: string;
  tile: TilePoint;
  tileBasis: "candidate" | "anchor" | "projected-suggested-land";
}

export interface TerrainHLink {
  fromName: string;
  toName: string;
  kind: "historical-corridor" | "prototype";
  note: string;
  candidate: RoadLinkCandidate;
  detourRatio: number;
  /** Forest tiles on the path (drawing density, not a rule). */
  forestTiles: number;
}

/** Existing v3 tile -> H grid: +184 (C west pad 40 + D west pad 32 +
 *  E west pad 16 + F west pad 32 + G west pad 32 + H west pad 32),
 *  +12 (terrain-B north pad). */
export const V3_TO_H = { dx: 184, dy: 12 } as const;

export function terrainHNodes(): TerrainHNode[] {
  const nodes: TerrainHNode[] = BITCHU_CANDIDATES.map((c) =>
    c.name === "備中松山城"
      ? { name: c.name, tile: { ...BITCHU_MATSUYAMA_SUGGESTED_TILE }, tileBasis: "projected-suggested-land" as const }
      : { name: c.name, tile: c.tile, tileBasis: "candidate" as const },
  );
  for (const a of BITCHU_ANCHORS) {
    nodes.push({ name: a.name, tile: { x: a.tile.x, y: a.tile.y }, tileBasis: "anchor" });
  }
  return nodes;
}

/** Measure all nine MAP-127 roads on terrain H. */
export function terrainHLinks(
  h: TerrainHData,
  current: TileMapData,
  nodes: readonly TerrainHNode[] = terrainHNodes(),
): TerrainHLink[] {
  const grid: TileMapData = {
    ...current,
    columns: h.columns,
    rows: h.rows,
    terrainRows: h.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_H.dx, y + V3_TO_H.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const links: TerrainHLink[] = [];
  for (const road of BITCHU_ROADS) {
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
        (t) => h.terrainRows[t.y]?.[t.x] === "F",
      ).length,
    });
  }
  return links;
}

/** True when the nine roads connect every candidate to an anchor. */
export function bitchuConnected(links: readonly TerrainHLink[]): boolean {
  const adjacency = new Map<string, Set<string>>();
  for (const l of links) {
    for (const [a, b] of [[l.fromName, l.toName], [l.toName, l.fromName]] as const) {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      adjacency.get(a)?.add(b);
    }
  }
  const anchors = new Set<string>(BITCHU_ANCHORS.map((a) => a.name));
  return BITCHU_CANDIDATES.every((cand) => {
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
