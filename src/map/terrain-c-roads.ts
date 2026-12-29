// Road tile paths for the Tokai candidates on terrain C (AK, MAP-114).
//
// MAP-112 proposed six Tokai candidates and eight roads (four Tokaido
// historical-corridor, four prototype) with tile paths undrawn;
// MAP-113 generated terrain C. This module measures a land path for
// every road on the C grid with the same drawing-effort weights as
// expansion-roads.ts (NOT march days/passability; CJ owns rules), so
// CJ can adopt/reject each connection with sea/lake/river/mountain
// crossings quantified. No road tile is added to any map data, the
// runtime does not import this, frozen v16 is untouched.
//
// Anchor reconciliation (found here): TOKAI_ANCHORS projected
// Tsutsujigasaki to (76,95) and Takato to (58,89), both river tiles
// on terrain C. Tsutsujigasaki/Odawara therefore use their existing
// placed tiles shifted onto C (+40 west pad, +12 = terrain-B north
// pad), and Takato uses the nearest land tile east, (59,89) forest,
// flagged as suggested. CJ's placed tiles may differ by a tile.
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import { TOKAI_CANDIDATES, TOKAI_ROADS } from "./expansion-tokai";
import type { TerrainCData } from "./terrain-c";
import type { TileMapData } from "./tile-map";

export interface TerrainCNode {
  name: string;
  tile: TilePoint;
  tileBasis: "candidate" | "existing-shifted" | "projected-suggested-land";
}

export interface TerrainCLink {
  fromName: string;
  toName: string;
  kind: "historical-corridor" | "prototype";
  note: string;
  candidate: RoadLinkCandidate;
  detourRatio: number;
  /** Forest tiles on the path (drawing density, not a rule). */
  forestTiles: number;
}

/** Existing v3 tile -> C grid: +40 (C west pad), +12 (B north pad). */
export const V3_TO_C = { dx: 40, dy: 12 } as const;

export function terrainCNodes(current: TileMapData): TerrainCNode[] {
  const nodes: TerrainCNode[] = TOKAI_CANDIDATES.map((c) => ({
    name: c.name,
    tile: c.tile,
    tileBasis: "candidate" as const,
  }));
  for (const name of ["躑躅ヶ崎館", "小田原城"]) {
    const castle = current.castles.find((c) => c.name === name);
    if (!castle) continue;
    const t = castle.tile ?? {
      x: Math.floor(castle.position.x / current.tileSize),
      y: Math.floor(castle.position.y / current.tileSize),
    };
    nodes.push({
      name,
      tile: { x: t.x + V3_TO_C.dx, y: t.y + V3_TO_C.dy },
      tileBasis: "existing-shifted",
    });
  }
  // Takato projection (58,89) is a river tile on C; nearest land east.
  nodes.push({ name: "高遠城", tile: { x: 59, y: 89 }, tileBasis: "projected-suggested-land" });
  return nodes;
}

/** Measure all eight MAP-112 roads on terrain C. */
export function terrainCLinks(
  c: TerrainCData,
  current: TileMapData,
  nodes: readonly TerrainCNode[] = terrainCNodes(current),
): TerrainCLink[] {
  const grid: TileMapData = {
    ...current,
    columns: c.columns,
    rows: c.rows,
    terrainRows: c.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_C.dx, y + V3_TO_C.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const links: TerrainCLink[] = [];
  for (const road of TOKAI_ROADS) {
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
        (t) => c.terrainRows[t.y]?.[t.x] === "F",
      ).length,
    });
  }
  return links;
}

/** True when the eight roads connect every candidate to an anchor. */
export function tokaiConnected(links: readonly TerrainCLink[]): boolean {
  const adjacency = new Map<string, Set<string>>();
  for (const l of links) {
    for (const [a, b] of [[l.fromName, l.toName], [l.toName, l.fromName]] as const) {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      adjacency.get(a)?.add(b);
    }
  }
  const anchors = new Set(["躑躅ヶ崎館", "小田原城", "高遠城"]);
  return TOKAI_CANDIDATES.every((cand) => {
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
