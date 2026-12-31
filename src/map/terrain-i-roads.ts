// Road tile paths for the Aki/Izumo/Hoki/Iwami candidates on
// terrain I (AK, MAP-132).
//
// MAP-130 proposed six Aki/Izumo/Hoki/Iwami candidates and seven
// roads (three historical-corridor, four prototype) with tile paths
// undrawn; MAP-131 generated terrain I (333x168, terrain H embedded
// verbatim at offset (32, 0)). This module measures a land path for
// every road on the I grid with the same drawing-effort weights as
// expansion-roads.ts (NOT march days/passability; CJ owns rules),
// so CJ can adopt/reject each connection with sea/lake/river/
// mountain crossings quantified -- in particular whether the
// Sanyodo corridor (Mihara->Sato-Kanayama) stays on land along the
// Seto Inland Sea coast, whether the Sanindo corridor
// (Gassantoda->Ueshi->Tottori) stays on land along the Sea of
// Japan coast, and how the inland prototype chain
// (Sato-Kanayama->Yoshida-Koriyama->Hinoyama->Yamabuki->
// Gassantoda) crosses the Chugoku mountains. No road tile is added
// to any map data, the runtime does not import this, frozen v16 is
// untouched.
//
// Node reconciliation: Yoshida-Koriyama's projection (43,140) is a
// river tile (inherited from terrain H), so the MAP-131 suggested
// land tile (42,140) forest is used for measurement and flagged
// "projected-suggested-land" (same handling as Bitchu-Matsuyama in
// MAP-129); the candidate data itself is not substituted. The
// Bitchu-Matsuyama anchor in MAP-130 likewise carries its river
// projection shifted to (76,134), so its MAP-128 suggested land
// tile shifted to (77,134) forest is used and flagged the same
// way (it is not a road endpoint here, only a blocked node). Other
// candidates and anchors use their MAP-130 I-grid tiles. CJ's
// placed tiles may differ by a tile.
import { AKI_ANCHORS, AKI_CANDIDATES, AKI_ROADS } from "./expansion-aki";
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import { YOSHIDA_KORIYAMA_SUGGESTED_TILE, type TerrainIData } from "./terrain-i";
import type { TileMapData } from "./tile-map";

export interface TerrainINode {
  name: string;
  tile: TilePoint;
  tileBasis: "candidate" | "anchor" | "projected-suggested-land";
}

export interface TerrainILink {
  fromName: string;
  toName: string;
  kind: "historical-corridor" | "prototype";
  note: string;
  candidate: RoadLinkCandidate;
  detourRatio: number;
  /** Forest tiles on the path (drawing density, not a rule). */
  forestTiles: number;
}

/** Existing v3 tile -> I grid: +216 (C west pad 40 + D west pad 32 +
 *  E west pad 16 + F west pad 32 + G west pad 32 + H west pad 32 +
 *  I west pad 32), +12 (terrain-B north pad). */
export const V3_TO_I = { dx: 216, dy: 12 } as const;

export function terrainINodes(): TerrainINode[] {
  const nodes: TerrainINode[] = AKI_CANDIDATES.map((c) =>
    c.name === "吉田郡山城"
      ? { name: c.name, tile: { ...YOSHIDA_KORIYAMA_SUGGESTED_TILE }, tileBasis: "projected-suggested-land" as const }
      : { name: c.name, tile: c.tile, tileBasis: "candidate" as const },
  );
  for (const a of AKI_ANCHORS) {
    if (a.name === "備中松山城") {
      nodes.push({ name: a.name, tile: { x: 77, y: 134 }, tileBasis: "projected-suggested-land" });
    } else {
      nodes.push({ name: a.name, tile: { x: a.tile.x, y: a.tile.y }, tileBasis: "anchor" });
    }
  }
  return nodes;
}

/** Measure all seven MAP-130 roads on terrain I. */
export function terrainILinks(
  i: TerrainIData,
  current: TileMapData,
  nodes: readonly TerrainINode[] = terrainINodes(),
): TerrainILink[] {
  const grid: TileMapData = {
    ...current,
    columns: i.columns,
    rows: i.rows,
    terrainRows: i.terrainRows,
    roadTiles: current.roadTiles.map(
      ([x, y]) => [x + V3_TO_I.dx, y + V3_TO_I.dy] as [number, number],
    ),
  };
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const links: TerrainILink[] = [];
  for (const road of AKI_ROADS) {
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
        (t) => i.terrainRows[t.y]?.[t.x] === "F",
      ).length,
    });
  }
  return links;
}

/** True when the seven roads connect every candidate to an anchor. */
export function akiConnected(links: readonly TerrainILink[]): boolean {
  const adjacency = new Map<string, Set<string>>();
  for (const l of links) {
    for (const [a, b] of [[l.fromName, l.toName], [l.toName, l.fromName]] as const) {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      adjacency.get(a)?.add(b);
    }
  }
  const anchors = new Set<string>(AKI_ANCHORS.map((a) => a.name));
  return AKI_CANDIDATES.every((cand) => {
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
