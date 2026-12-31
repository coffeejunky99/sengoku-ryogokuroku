// Bizen/Mimasaka/Tajima next-region expansion candidates
// (AK map lead, 2026-12-31, MAP-124).
//
// Continuation of the nationwide playable expansion (user direct
// instruction 2026-12-29 via CJ, SENGOKU-EXPANSION-20261229) after
// Harima (MAP-121..123, terrain F). Planning data only: nothing in
// the runtime imports this yet, game rules / frozen v16 / formal
// values are unchanged, and adoption (faction, stats, kamon,
// colours) is CJ's call. Kamon are all null per the user
// instruction 2026-12-29 (historically evidenced only).
//
// Era yardstick is the same 1550s-1570s scenario assumption as the
// earlier expansion files. Kakuzan (Tsuyama) is borderline: the
// Yamana castle there was abandoned after the Onin War weakened
// the clan, so a Sengoku scenario may not have an active castle
// on the site (the Mori rebuild is 1603-1616). Excluded for
// spacing at this tile scale (the >=6-tile rule): Yagi (~5.7
// tiles from Takeda) and Tatsuno (~5.1 tiles from Himeji, as in
// MAP-121; CJ may still prefer Tatsuno Akamatsu over Himeji).
// Excluded as period-inappropriate: Izushi (1604) and Arikoyama
// (1574, successor to Konosumiyama).

import type { KinkiCandidate } from "./expansion-kinki";
import type { TokaiRoad } from "./expansion-tokai";

export type BizenCandidate = KinkiCandidate;

/**
 * Terrain extension needed west of terrain F (237x168,
 * lon 134.175-140.840625, lat 34.03620689655172-37.87413793103448;
 * 0.028125 deg lon / ~0.022845 deg lat per tile). Padding west 32
 * keeps every candidate >=12 tiles from the new western border
 * (Kanagawa/Okayama land at x=23) and leaves headroom toward
 * Bitchu, matching the margin rule used for terrains B-F.
 * Generation is the next slot; land/water and road tile paths are
 * unverified until then.
 */
export const BIZEN_TERRAIN_EXTENSION = {
  baseColumns: 237,
  baseRows: 168,
  padWest: 32,
  columns: 269,
  rows: 168,
  lon0: 133.275,
  lon1: 140.840625,
  lat0: 34.03620689655172,
  lat1: 37.87413793103448,
  status: "spec-only-generation-next-slot",
} as const;

/** Existing anchors (terrain-F tiles shifted +32 west padding). */
export const BIZEN_ANCHORS = [
  { name: "姫路城", tile: { x: 50, y: 132 } },
  { name: "黒井城", tile: { x: 65, y: 117 } },
] as const;

export const BIZEN_CANDIDATES: readonly BizenCandidate[] = [
  {
    castleId: "tenjinyama-jo-bizen",
    name: "天神山城",
    eraName: "天神山城",
    lat: 34.8493528,
    lon: 134.1259944,
    tile: { x: 30, y: 132 },
    eraVerdict: "fits",
    eraHouse: "浦上氏",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E5%A4%A9%E7%A5%9E%E5%B1%B1%E5%9F%8E_(%E5%82%99%E5%89%8D%E5%9B%BD)",
      "https://www.pref.okayama.lg.jp/uploaded/attachment/262279.pdf",
    ],
    note: "備前・播磨・美作を支配した浦上宗景の居城で、備前最大級の山城（岡山県指定史跡、県公式）。天文末期（1554年頃）に宗景が三石城から移って築いたとされ、天正3年（1575）に宇喜多直家に攻められ落城した。座標はWikipedia座標欄。",
  },
  {
    castleId: "kanagawa-jo",
    name: "金川城",
    eraName: "金川城（玉松城）",
    lat: 34.8041611,
    lon: 133.9312889,
    tile: { x: 23, y: 134 },
    eraVerdict: "fits",
    eraHouse: "松田氏",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E9%87%91%E5%B7%9D%E5%9F%8E",
      "https://www.city.okayama.jp/shisei/cmsfiles/contents/0000066/66208/P08.pdf",
    ],
    note: "備前西部を支配した松田氏の本拠で、天神山城と並ぶ備前最大級の中世山城。永禄11年（1568）に宇喜多直家に攻められ松田氏は滅亡した（岡山市公式）。座標はWikipedia座標欄。",
  },
  {
    castleId: "okayama-jo",
    name: "岡山城",
    eraName: "石山城（のち岡山城）",
    lat: 34.6653,
    lon: 133.9361,
    tile: { x: 23, y: 140 },
    eraVerdict: "fits",
    eraHouse: "金光氏（松田氏配下）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E5%B2%A1%E5%B1%B1%E5%9F%8E"],
    note: "戦国期は石山の丘の石山城で、大永年間（1521-1528）から金光氏が居城し金川城主松田氏に仕えた。元亀元年（1570）に宇喜多直家が金光宗高を謀殺して支配し、天正元年（1573）に移転・改築した。シナリオ年次では石山城・金光氏が正しい。座標はWikipedia座標欄（現在の岡山城位置）。",
  },
  {
    castleId: "kakuzan-jo",
    name: "鶴山城",
    eraName: "鶴山城（のち津山城）",
    lat: 35.0627694,
    lon: 134.0049528,
    tile: { x: 25, y: 123 },
    eraVerdict: "borderline",
    eraHouse: "山名氏（応仁の乱後に衰退・廃城とされる）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E6%B4%A5%E5%B1%B1%E5%9F%8E"],
    note: "嘉吉年間（1441-1444）に美作守護山名教清が鶴山に築城したが、応仁の乱で山名氏が衰えると廃城になったとされる。現在の津山城は森忠政が1603年から1616年にかけて再築したもので、戦国期に稼働する城があったかは要CJ判断のためborderline。座標はWikipedia座標欄。",
  },
  {
    castleId: "takeda-jo-tajima",
    name: "竹田城",
    eraName: "竹田城",
    lat: 35.300525,
    lon: 134.8289139,
    tile: { x: 55, y: 112 },
    eraVerdict: "fits",
    eraHouse: "太田垣氏（山名氏配下）",
    kamon: null,
    sources: ["https://en.wikipedia.org/wiki/Takeda_Castle"],
    note: "但馬守護山名宗全の命で家臣太田垣光景が嘉吉年間（1441年頃）に築いたと伝わる山城で、山陰道と播磨への道の交点を押さえた。天正5年（1577）に羽柴秀長が入城した。国の史跡。座標はWikipedia座標欄。",
  },
  {
    castleId: "konosumiyama-jo",
    name: "此隅山城",
    eraName: "此隅山城",
    lat: 35.487722,
    lon: 134.872806,
    tile: { x: 56, y: 104 },
    eraVerdict: "fits",
    eraHouse: "山名氏",
    kamon: null,
    sources: [
      "http://ja.wikipedia.org/wiki/此隅山城",
      "https://bunka.nii.ac.jp/heritages/detail/210750",
    ],
    note: "但馬守護山名氏の本城で、文中年間（1372-1374）に山名師義が築城したと伝わり、永禄頃まで使われた（文化遺産オンライン）。天正2年（1574）に有子山城へ移って廃城。国の史跡「山名氏城跡」。座標はWikipedia座標欄。",
  },
];

export const BIZEN_ROADS: readonly TokaiRoad[] = [
  { from: "姫路城", to: "天神山城", kind: "historical-corridor", note: "山陽道回廊。タイル経路未描画、地形生成後に検証。" },
  { from: "天神山城", to: "金川城", kind: "prototype", note: "備前東西の接続試作。史実街道とは主張しない。" },
  { from: "天神山城", to: "岡山城", kind: "prototype", note: "吉井川沿いの接続試作。史実街道とは主張しない。" },
  { from: "金川城", to: "岡山城", kind: "prototype", note: "旭川沿いの接続試作。史実街道とは主張しない。" },
  { from: "金川城", to: "鶴山城", kind: "prototype", note: "備前から美作への接続試作。史実街道とは主張しない。" },
  { from: "天神山城", to: "鶴山城", kind: "prototype", note: "吉井川上流への接続試作。史実街道とは主張しない。" },
  { from: "鶴山城", to: "竹田城", kind: "prototype", note: "美作から但馬への接続試作。史実街道とは主張しない。" },
  { from: "竹田城", to: "此隅山城", kind: "prototype", note: "但馬南北の接続試作。史実街道とは主張しない。" },
  { from: "黒井城", to: "竹田城", kind: "historical-corridor", note: "山陰道回廊。タイル経路未描画、地形生成後に検証。" },
];

export interface BizenPlanIssues {
  duplicateTiles: string[];
  tooClosePairs: string[];
  edgeViolations: string[];
  disconnected: string[];
}

/** Structural checks CJ can re-run: unique tiles, >=6-tile spacing,
 *  >=12-tile border margin, and every candidate connected (via the
 *  road graph) to at least one existing anchor. Terrain land/water
 *  and road tile paths cannot be checked until generation. */
export function checkBizenPlan(
  candidates: readonly BizenCandidate[] = BIZEN_CANDIDATES,
  roads: readonly TokaiRoad[] = BIZEN_ROADS,
): BizenPlanIssues {
  const ext = BIZEN_TERRAIN_EXTENSION;
  const seen = new Map<string, string>();
  const duplicateTiles: string[] = [];
  for (const c of candidates) {
    const key = `${String(c.tile.x)},${String(c.tile.y)}`;
    if (seen.has(key)) duplicateTiles.push(`${seen.get(key) ?? "?"}=${c.name}@${key}`);
    seen.set(key, c.name);
  }
  const tooClosePairs: string[] = [];
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const a = candidates[i];
      const b = candidates[j];
      if (!a || !b) continue;
      const d = Math.hypot(a.tile.x - b.tile.x, a.tile.y - b.tile.y);
      if (d < 6) tooClosePairs.push(`${a.name}-${b.name}:${d.toFixed(1)}`);
    }
  }
  const edgeViolations = candidates
    .filter(
      (c) =>
        Math.min(c.tile.x, c.tile.y, ext.columns - 1 - c.tile.x, ext.rows - 1 - c.tile.y) < 12,
    )
    .map((c) => c.name);
  const adj = new Map<string, Set<string>>();
  for (const r of roads) {
    if (!adj.has(r.from)) adj.set(r.from, new Set());
    if (!adj.has(r.to)) adj.set(r.to, new Set());
    adj.get(r.from)?.add(r.to);
    adj.get(r.to)?.add(r.from);
  }
  const reached = new Set<string>(BIZEN_ANCHORS.map((a) => a.name));
  const queue = [...reached];
  while (queue.length) {
    const n = queue.pop();
    if (n === undefined) break;
    for (const m of adj.get(n) ?? []) {
      if (!reached.has(m)) {
        reached.add(m);
        queue.push(m);
      }
    }
  }
  const disconnected = candidates.filter((c) => !reached.has(c.name)).map((c) => c.name);
  return { duplicateTiles, tooClosePairs, edgeViolations, disconnected };
}
