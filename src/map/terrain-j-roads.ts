// Road tile paths for the Suo/Nagato/western-Iwami candidates on
// terrain J (AK, MAP-136).
//
// MAP-133 proposed five Suo/Nagato/western-Iwami candidates and six
// roads (two historical-corridor, four prototype) with tile paths
// undrawn; MAP-135 generated terrain J (365x184, terrain I embedded
// verbatim at offset (32, 0)). This module measures a land path for
// every road on the J grid with the same drawing-effort weights as
// expansion-roads.ts (NOT march days/passability; CJ owns rules),
// so CJ can adopt/reject each connection with sea/lake/river/
// mountain crossings quantified -- in particular whether the long
// Sanyodo corridor leg (Sato-Kanayama->Wakayama, ~30 tiles
// straight, no era-fitting intermediate confirmed in MAP-133)
// stays on land along the Seto Inland Sea coast, whether the
// Sanindo corridor (Nanao->Yamabuki) stays on land along the Sea
// of Japan coast, and how the prototype chain (Wakayama->
// Konomine->Kushizaki / Konomine->Tsuwano->Nanao) crosses western
// Suo/Nagato and the Iwami mountains. No road tile is added to any
// map data, the runtime does not import this, frozen v16 is
// untouched.
//
// Node reconciliation: Kushizaki's projection (14,170) is a sea
// tile, so the MAP-135 suggested land tile (13,170) forest is used
// for measurement and flagged "projected-suggested-land" (same
// handling as Yoshida-Koriyama in MAP-132); the candidate data
// itself is not substituted. The Yoshida-Koriyama anchor in
// MAP-133 likewise carries its river projection shifted to
// (75,140), so its MAP-131 suggested land tile shifted to (74,140)
// forest is used and flagged the same way (it is not a road
// endpoint here, only a blocked node). Other candidates and
// anchors use their MAP-133 J-grid tiles. CJ's placed tiles may
// differ by a tile.
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import { SUO_ANCHORS, SUO_CANDIDATES, SUO_ROADS } from "./expansion-suo";
import { KUSHIZAKI_SUGGESTED_TILE, type TerrainJData } from "./terrain-j";
import type { TileMapData } from "./tile-map";

export interface TerrainJNode {
  name: string;
  tile: TilePoint;
  tileBasis: "candidate" | "anchor" | "projected-suggested-land";
}

export interface TerrainJLink {
  fromName: string;
  toName: string;
  kind: "historical-corridor" | "prototype";
  note: string;
  candidate: RoadLinkCandidate;
  detourRatio: number;
  /** Forest tiles on the path (drawing density, not a rule). */
  forestTiles: number;
}

/** Existing v3 tile -> J grid: +248 (C west pad 40 + D west pad 32 +
 *  E west pad 16 + F west pad 32 + G west pad 32 + H west pad 32 +
 *  I west pad 32 + J west pad 32), +12 (terrain-B north pad). */
export const V3_TO_J = { dx: 248, dy: 12 } as const;

export function terrainJNodes(): TerrainJNode[] {
  const nodes: TerrainJNode[] = SUO_CANDIDATES.map((c) =>
    c.name === "櫛崎城"
      ? { name: c.name, tile: { ...KUSHIZAKI_SUGGESTED_TILE }, tileBasis: "projected-suggested-land" as const }
      : { name: c.name, tile: c.tile, tileBasis: "candidate" as const },
  );
  for (const a of SUO_ANCHORS) {
    if (a.name === "吉田郡山城") {
      nodes.push({ name: a.name, tile: { x: 74, y: 140 }, tileBasis: "projected-suggested-land" });
    } else {
      nodes.push({ name: a.name, tile: { x: a.tile.x, y: a.tile.y }, tileBasis: "anchor" });
    }
  }
  return nodes;
}

/** Measure all six MAP-133 roads on terrain J. */
export function terrainJLinks(
  j: TerrainJData,
  current: TileMapData,
  nodes: readonly TerrainJNode[] = terrainJNodes(),
): TerrainJLink[] {
  const grid: TileMapData = {
    ...current,
    columns: j.columns,
    rows: j.rows,
    terrainRows: j.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_J.dx, y + V3_TO_J.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const links: TerrainJLink[] = [];
  for (const road of SUO_ROADS) {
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
        (t) => j.terrainRows[t.y]?.[t.x] === "F",
      ).length,
    });
  }
  return links;
}

/** True when the six roads connect every candidate to an anchor. */
export function suoConnected(links: readonly TerrainJLink[]): boolean {
  const adjacency = new Map<string, Set<string>>();
  for (const l of links) {
    for (const [a, b] of [[l.fromName, l.toName], [l.toName, l.fromName]] as const) {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      adjacency.get(a)?.add(b);
    }
  }
  const anchors = new Set<string>(SUO_ANCHORS.map((a) => a.name));
  return SUO_CANDIDATES.every((cand) => {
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
