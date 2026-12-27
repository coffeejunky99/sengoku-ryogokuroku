// Road-connection candidates on wide-area terrain B (AK, 2026-12-28).
//
// CJ's 2026-12-28 07:15 slot connected terrain B (MAP-95) as a
// non-public opt-in and left as next checks: the four candidate
// castles' history/location/road basis, rivers/lakes in the added
// area (drawn in MAP-96, after that slot), and terrain-generation
// reproducibility. This module answers the road-basis part: for
// Kurokawa, Nihonmatsu, Mito and Tsuchiura it measures land paths
// on the B grid (117x128, MAP-96 water included) along corridors
// that later became named kaido, plus geometry-only alternatives
// for comparison.
//
// Caveats, kept explicit for CJ:
//   - The named kaido (Nihonmatsu/Aizu, Oshu, Mito) were formalised
//     in the Edo period. They are corridor evidence (the passes and
//     river crossings geography forces), not proof of a Sengoku
//     highway of that name; Sengoku movement used predecessor roads.
//   - Path weights are the drawing-effort weights of
//     expansion-roads.ts, NOT march days or passability rules.
//   - Utsunomiya/Edo/Yuki/Iwatsuki/Sakado node tiles are AK's
//     projection (suggested land tile where the projection lands on
//     a river), shifted +12 north; CJ's placed tiles in the private
//     19-castle build may differ by a tile.
// Nothing in the runtime imports this; no road tile is added to any
// map data and frozen v16 is untouched.
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import { shiftToB, type TerrainBData } from "./terrain-b";
import type { TileMapData } from "./tile-map";

export interface TerrainBNode {
  id: string;
  name: string;
  tile: TilePoint;
  /** How the tile was obtained, for CJ to reconcile with placed tiles. */
  tileBasis: "target-castle" | "existing-shifted" | "projected-shifted";
}

export interface TerrainBLinkSpec {
  fromId: string;
  toId: string;
  /** Corridor name, or null for geometry-only alternatives. */
  corridor: string | null;
  /** Why this corridor, in Japanese for CJ review. */
  basis: string;
  sourceUrl: string | null;
  /** Recommended for the 23-castle network, vs measured alternative. */
  recommended: boolean;
}

export interface TerrainBLink extends TerrainBLinkSpec {
  fromName: string;
  toName: string;
  candidate: RoadLinkCandidate;
  /** pathLength / straight-line; 1 = perfectly straight. */
  detourRatio: number;
}

/**
 * Node tiles on the B grid. Existing castles shift by (0,+12);
 * stage-1 nodes use the expansion plan's tile (or its suggested
 * land tile) shifted the same way, passed in by the caller so this
 * module stays free of dataset imports.
 */
export function terrainBNodes(
  b: TerrainBData,
  current: TileMapData,
  stage1Tiles: readonly { id: string; name: string; tile: TilePoint }[],
): TerrainBNode[] {
  const nodes: TerrainBNode[] = b.targetCastles.map((c) => ({
    id: c.name,
    name: c.name,
    tile: c.tile,
    tileBasis: "target-castle" as const,
  }));
  for (const c of current.castles) {
    nodes.push({
      id: c.id,
      name: c.name,
      tile: shiftToB(b, {
        x: c.tile?.x ?? Math.floor(c.position.x / current.tileSize),
        y: c.tile?.y ?? Math.floor(c.position.y / current.tileSize),
      }),
      tileBasis: "existing-shifted",
    });
  }
  for (const s of stage1Tiles) {
    nodes.push({ id: s.id, name: s.name, tile: shiftToB(b, s.tile), tileBasis: "projected-shifted" });
  }
  return nodes;
}

const TARGET = {
  kurokawa: "会津若松城（黒川城）",
  tsuchiura: "土浦城",
  nihonmatsu: "二本松城",
  mito: "水戸城",
} as const;

/**
 * Four recommended links (one corridor per castle pair, chaining
 * Kurokawa-Nihonmatsu-Utsunomiya and Mito-Tsuchiura-Edo) and four
 * measured alternatives that are shorter on paper but lack a named
 * corridor basis or cross far more forest/mountain.
 */
export const TERRAIN_B_LINK_SPECS: readonly TerrainBLinkSpec[] = [
  {
    fromId: TARGET.kurokawa,
    toId: TARGET.nihonmatsu,
    corridor: "二本松街道（会津街道）",
    basis:
      "会津若松と二本松を結び奥州街道へ接続する街道。猪苗代湖北岸の下街道／南岸の上街道があり、計測経路は北岸側を通る",
    sourceUrl: "http://ja.wikipedia.org/wiki/二本松街道",
    recommended: true,
  },
  {
    fromId: TARGET.nihonmatsu,
    toId: "utsunomiya-jo",
    corridor: "奥州街道",
    basis:
      "宇都宮から白河を経て郡山・二本松へ至る幹線。安積・安達の宿場列（郡山・本宮・杉田・二本松等）が回廊を示す",
    sourceUrl:
      "http://fkeizai.in.arena.ne.jp/wordpress/wp-content/uploads/2021/04/2105asakanorekisi.pdf",
    recommended: true,
  },
  {
    fromId: TARGET.mito,
    toId: TARGET.tsuchiura,
    corridor: "水戸街道",
    basis:
      "水戸から長岡・小幡・府中（石岡）・稲吉・中貫を経て土浦へ至る宿場列。計測経路は霞ヶ浦西岸側を通る",
    sourceUrl: "https://ja.wikipedia.org/wiki/%E6%B0%B4%E6%88%B8%E8%A1%97%E9%81%93",
    recommended: true,
  },
  {
    fromId: TARGET.tsuchiura,
    toId: "edo-jo",
    corridor: "水戸街道",
    basis:
      "土浦から荒川沖・牛久・取手・松戸・千住を経て江戸へ至る宿場列。利根川・江戸川の渡河が河川タイルとして現れる",
    sourceUrl: "https://ja.wikipedia.org/wiki/%E6%B0%B4%E6%88%B8%E8%A1%97%E9%81%93",
    recommended: true,
  },
  {
    fromId: TARGET.mito,
    toId: "utsunomiya-jo",
    corridor: null,
    basis: "幾何のみの代替案。笠間経由の回廊根拠は今回未確認のため推奨に入れない",
    sourceUrl: null,
    recommended: false,
  },
  {
    fromId: TARGET.tsuchiura,
    toId: "yuki-jo",
    corridor: null,
    basis: "幾何のみの代替案。結城への named 街道根拠は今回未確認",
    sourceUrl: null,
    recommended: false,
  },
  {
    fromId: TARGET.nihonmatsu,
    toId: TARGET.mito,
    corridor: null,
    basis: "幾何のみの代替案。直結街道の根拠未確認で、推奨経路（二本松→宇都宮→…→土浦→水戸）より単独では長い",
    sourceUrl: null,
    recommended: false,
  },
  {
    fromId: TARGET.kurokawa,
    toId: "castle_sakado",
    corridor: null,
    basis: "幾何のみの代替案。森林・山タイルが多く、二本松経由より描画負担が大きい",
    sourceUrl: null,
    recommended: false,
  },
];

/**
 * Measure every spec on the B grid. Existing road tiles shift +12
 * north so reuse is credited; paths never cross sea/lake (describeLink
 * weights) or a third node's tile.
 */
export function terrainBLinks(
  b: TerrainBData,
  current: TileMapData,
  nodes: readonly TerrainBNode[],
  specs: readonly TerrainBLinkSpec[] = TERRAIN_B_LINK_SPECS,
): TerrainBLink[] {
  const grid: TileMapData = {
    ...current,
    columns: b.columns,
    rows: b.rows,
    terrainRows: b.terrainRows,
    roadTiles: current.roadTiles.map(([x, y]) => [x, y + b.padNorth] as [number, number]),
  };
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const links: TerrainBLink[] = [];
  for (const spec of specs) {
    const from = byId.get(spec.fromId);
    const to = byId.get(spec.toId);
    if (!from || !to) continue;
    // Block third-castle tiles; a stage-1 alias of a target castle
    // (Tsuchiura/Kurokawa appear in both lists) shares the endpoint
    // tile and must not block its own goal.
    const blocked = new Set(
      nodes
        .filter(
          (n) =>
            n.id !== from.id &&
            n.id !== to.id &&
            !(n.tile.x === from.tile.x && n.tile.y === from.tile.y) &&
            !(n.tile.x === to.tile.x && n.tile.y === to.tile.y),
        )
        .map((n) => `${String(n.tile.x)},${String(n.tile.y)}`),
    );
    const candidate = describeLink(grid, from.tile, to.id, to.name, to.tile, blocked);
    if (!candidate) continue;
    links.push({
      ...spec,
      fromName: from.name,
      toName: to.name,
      candidate,
      detourRatio: candidate.pathLengthTiles / candidate.straightTiles,
    });
  }
  return links;
}

/**
 * True when the recommended links connect every target castle to at
 * least one non-target node (existing or stage-1), i.e. no target is
 * left as an isolated component.
 */
export function targetsConnected(links: readonly TerrainBLink[]): boolean {
  const adjacency = new Map<string, Set<string>>();
  for (const l of links.filter((x) => x.recommended)) {
    for (const [a, c] of [
      [l.fromId, l.toId],
      [l.toId, l.fromId],
    ] as const) {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      adjacency.get(a)?.add(c);
    }
  }
  const targetIds = new Set<string>(Object.values(TARGET));
  return [...targetIds].every((id) => {
    const seen = new Set([id]);
    const queue = [id];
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
    return [...seen].some((x) => !targetIds.has(x));
  });
}

export interface TerrainBLinkRobustness {
  fromId: string;
  toId: string;
  fromName: string;
  toName: string;
  /** Endpoint offset combinations tried (both endpoints, -1..1 each). */
  combinations: number;
  /** Combinations where a shifted endpoint lands on sea/lake or a
   * third castle's tile, i.e. not a plausible placed tile. */
  implausiblePlacements: number;
  /** Plausible combinations with a land path found. */
  pathsFound: number;
  /** Plausible combinations whose path crosses sea/lake or a third
   * castle tile (must stay 0 for CJ route acceptance). */
  crossings: number;
  minPathTiles: number;
  maxPathTiles: number;
  maxDetourRatio: number;
  maxRiverTiles: number;
  maxMountainTiles: number;
}

/**
 * CJ's 2026-12-28 08:15 slot left MAP-97's four recommended links
 * unadopted: CJ's placed tiles for the existing 19 castles may differ
 * from AK's projection by a tile, so CJ re-measures from the real
 * placed tiles. This checks the same concern from AK's side: shift
 * both endpoints of each recommended link by every offset in
 * {-1,0,1}^2 (81 combinations) and confirm a land path still exists
 * without crossing sea/lake or a third castle, with bounded detour.
 * A link that only works for one exact endpoint pair would be fragile
 * under CJ's re-measurement; these are not.
 */
export function terrainBLinkRobustness(
  b: TerrainBData,
  current: TileMapData,
  nodes: readonly TerrainBNode[],
  specs: readonly TerrainBLinkSpec[] = TERRAIN_B_LINK_SPECS,
): TerrainBLinkRobustness[] {
  const grid: TileMapData = {
    ...current,
    columns: b.columns,
    rows: b.rows,
    terrainRows: b.terrainRows,
    roadTiles: current.roadTiles.map(([x, y]) => [x, y + b.padNorth] as [number, number]),
  };
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const results: TerrainBLinkRobustness[] = [];
  for (const spec of specs.filter((s) => s.recommended)) {
    const from = byId.get(spec.fromId);
    const to = byId.get(spec.toId);
    if (!from || !to) continue;
    // Third-castle tiles: every node except the two endpoints and
    // aliases sharing an endpoint's original tile.
    const thirdTiles = new Set(
      nodes
        .filter(
          (n) =>
            n.id !== from.id &&
            n.id !== to.id &&
            !(n.tile.x === from.tile.x && n.tile.y === from.tile.y) &&
            !(n.tile.x === to.tile.x && n.tile.y === to.tile.y),
        )
        .map((n) => `${String(n.tile.x)},${String(n.tile.y)}`),
    );
    let combinations = 0;
    let implausible = 0;
    let found = 0;
    let crossings = 0;
    let minPath = Infinity;
    let maxPath = 0;
    let maxDetour = 0;
    let maxRiver = 0;
    let maxMountain = 0;
    for (let fdy = -1; fdy <= 1; fdy++) {
      for (let fdx = -1; fdx <= 1; fdx++) {
        for (let tdy = -1; tdy <= 1; tdy++) {
          for (let tdx = -1; tdx <= 1; tdx++) {
            combinations++;
            const start = { x: from.tile.x + fdx, y: from.tile.y + fdy };
            const goal = { x: to.tile.x + tdx, y: to.tile.y + tdy };
            const startCode = b.terrainRows[start.y]?.[start.x];
            const goalCode = b.terrainRows[goal.y]?.[goal.x];
            if (
              startCode === undefined ||
              goalCode === undefined ||
              startCode === "S" ||
              startCode === "L" ||
              goalCode === "S" ||
              goalCode === "L" ||
              thirdTiles.has(`${String(start.x)},${String(start.y)}`) ||
              thirdTiles.has(`${String(goal.x)},${String(goal.y)}`)
            ) {
              implausible++;
              continue;
            }
            const candidate = describeLink(grid, start, to.id, to.name, goal, thirdTiles);
            if (!candidate) continue;
            found++;
            const crosses = candidate.pathTiles.some(
              (t, i) =>
                b.terrainRows[t.y]?.[t.x] === "S" ||
                b.terrainRows[t.y]?.[t.x] === "L" ||
                (i > 0 &&
                  i < candidate.pathTiles.length - 1 &&
                  thirdTiles.has(`${String(t.x)},${String(t.y)}`)),
            );
            if (crosses) crossings++;
            minPath = Math.min(minPath, candidate.pathLengthTiles);
            maxPath = Math.max(maxPath, candidate.pathLengthTiles);
            maxDetour = Math.max(
              maxDetour,
              candidate.pathLengthTiles / candidate.straightTiles,
            );
            maxRiver = Math.max(maxRiver, candidate.riverTiles);
            maxMountain = Math.max(maxMountain, candidate.mountainTiles);
          }
        }
      }
    }
    results.push({
      fromId: spec.fromId,
      toId: spec.toId,
      fromName: from.name,
      toName: to.name,
      combinations,
      implausiblePlacements: implausible,
      pathsFound: found,
      crossings,
      minPathTiles: minPath,
      maxPathTiles: maxPath,
      maxDetourRatio: maxDetour,
      maxRiverTiles: maxRiver,
      maxMountainTiles: maxMountain,
    });
  }
  return results;
}
