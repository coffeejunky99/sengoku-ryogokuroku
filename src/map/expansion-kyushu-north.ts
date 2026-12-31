// Northern Kyushu (Buzen/Chikuzen) next-region expansion
// candidates (AK map lead, 2027-01-01, MAP-137).
//
// Continuation of the nationwide playable expansion (user direct
// instruction 2026-12-29 via CJ, SENGOKU-EXPANSION-20261229) after
// Suo/Nagato/western-Iwami (MAP-133..136, terrain J). Planning data
// only: nothing in the runtime imports this yet, game rules /
// frozen v16 / formal values are unchanged, and adoption
// (faction, stats, kamon, colours) is CJ's call. Kamon are all
// null per the user instruction 2026-12-29 (historically
// evidenced only).
//
// Era yardstick is the same 1550s-1570s scenario assumption as
// the earlier expansion files. Excluded as period-inappropriate:
// Nakatsu (1588), Najima (1587), Fukuoka (1601) and the Akizuki
// jin'ya (1624; the era Akizuki seat is Kosho-yama below).
// Excluded for spacing at this tile scale (the >=6-tile rule):
// Kawara-dake (~4.0 tiles from Umagatake; CJ may prefer it as
// the inland Buzen node), Iwaya (next to Homan; Takahashi
// Shoun's 1586 last stand, represented here by Homan) and
// Kokura (~4.6 tiles from Moji).
//
// Kanmon note for CJ: Moji projects to (45,171), immediately
// south of the Kushizaki anchor's suggested land tile (45,170)
// across the strait. Both are historically real rival seats
// (Mori vs Otomo), but at this tile scale they are adjacent;
// CJ may adopt both as a strait pair or keep only one node.

import type { KinkiCandidate } from "./expansion-kinki";
import type { TokaiRoad } from "./expansion-tokai";

export type KyushuNorthCandidate = KinkiCandidate;

/**
 * Terrain extension needed west and south of terrain J (365x184,
 * lon 130.575-140.840625, lat 33.67068965517242-37.87413793103448;
 * 0.028125 deg lon / ~0.022845 deg lat per tile). Padding west
 * 32 and south 24 keeps every candidate >=12 tiles from the new
 * borders (smallest margin: Kosho-yama, 15 tiles from the south
 * border) and leaves headroom toward Hizen/Chikugo. Generation
 * is the next slot; land/water and road tile paths are
 * unverified until then.
 */
export const KYUSHU_NORTH_TERRAIN_EXTENSION = {
  baseColumns: 365,
  baseRows: 184,
  padWest: 32,
  padSouth: 24,
  columns: 397,
  rows: 208,
  lon0: 129.675,
  lon1: 140.840625,
  lat0: 33.122413793103455,
  lat1: 37.87413793103448,
  status: "spec-only-generation-next-slot",
} as const;

/** Existing anchor (terrain-J tile shifted +32 west padding;
 *  Kushizaki uses the MAP-135 suggested land tile (13,170),
 *  projection (14,170) sea not substituted). */
export const KYUSHU_NORTH_ANCHORS = [
  { name: "櫛崎城", tile: { x: 45, y: 170 } },
] as const;

export const KYUSHU_NORTH_CANDIDATES: readonly KyushuNorthCandidate[] = [
  {
    castleId: "moji-jo",
    name: "門司城",
    eraName: "門司城",
    lat: 33.958056,
    lon: 130.968722,
    tile: { x: 45, y: 171 },
    eraVerdict: "fits",
    eraHouse: "毛利氏（大友氏と争奪）",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/門司城"],
    note: "豊前企救郡、関門海峡を望む古城山の山城。大内氏滅亡後は毛利・大友両氏の争奪地となり、永禄4年（1561）の門司城の戦いで毛利方が大友軍を退け、永禄7年（1564）の和睦で毛利氏勢力下に残った。櫛崎アンカーと海峡を挟んで隣接タイルになる点はCJ判断。座標はWikipedia座標欄。",
  },
  {
    castleId: "umagatake-jo",
    name: "馬ヶ岳城",
    eraName: "馬ヶ岳城",
    lat: 33.678744,
    lon: 130.945936,
    tile: { x: 45, y: 183 },
    eraVerdict: "fits",
    eraHouse: "大友氏",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E9%A6%AC%E3%83%B6%E5%B2%B3%E5%9F%8E",
      "https://www.navitime.co.jp/poi?spt=02037.0009452",
    ],
    note: "豊前京都郡、京都平野を見下ろす標高216mの山城で、行橋市指定史跡。弘治2年（1556）に神代武総が入城し翌年大友義鎮の攻撃で落城するなど大友・大内・毛利の争奪地。座標は山頂位置の緯度経度（NAVITIME）。",
  },
  {
    castleId: "nagaiwa-jo-buzen",
    name: "長岩城",
    eraName: "長岩城",
    lat: 33.49668837701525,
    lon: 131.05019355188418,
    tile: { x: 48, y: 191 },
    eraVerdict: "fits",
    eraHouse: "野仲氏（豊前宇都宮氏一族）",
    kamon: null,
    sources: [
      "http://ja.wikipedia.org/wiki/長岩城_(豊前国)",
      "https://www.japancastle.jp/2017/08/Nagaiwa-castle.html",
    ],
    note: "豊前南部の耶馬渓、扇山（標高530m）の大規模山城で大分県指定史跡。豊前宇都宮氏（城井氏）一族の野仲氏の居城で、天正16年（1588）に黒田長政に攻められ落城・廃城。座標は出典ページの位置データ。",
  },
  {
    castleId: "tachibanayama-jo",
    name: "立花山城",
    eraName: "立花山城（立花城）",
    lat: 33.67973,
    lon: 130.468051,
    tile: { x: 28, y: 183 },
    eraVerdict: "fits",
    eraHouse: "立花氏（大友氏）",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E7%AB%8B%E8%8A%B1%E5%B1%B1%E5%9F%8E",
      "https://bunkazai.city.fukuoka.lg.jp/cultural_properties/detail/489",
    ],
    note: "筑前、標高367mの立花山全体を要塞化した「筑前の要塞」。大友氏分家の立花氏の居城で、戦国期は大内・毛利と大友の激戦地。永禄11年（1568）の立花鑑載の叛乱後は戸次鑑連（立花道雪）が入城した。座標はWikipedia座標欄。",
  },
  {
    castleId: "homan-jo",
    name: "宝満山城",
    eraName: "宝満城（宝満山城）",
    lat: 33.539694,
    lon: 130.569,
    tile: { x: 31, y: 189 },
    eraVerdict: "fits",
    eraHouse: "高橋氏（大友氏重臣）",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E5%AE%9D%E6%BA%80%E5%B1%B1",
      "https://www.jp-history.info/en/castle-area/9833.html",
    ],
    note: "筑前御笠郡、標高829mの宝満山頂の山城。天文年間に大友氏の代官・高橋氏が築いたと伝わり、のち高橋紹運の次男・統増が城主となった。近接する岩屋城は間隔不足で除外し、高橋氏は本城で代表させる。座標は宝満山山頂位置。",
  },
  {
    castleId: "koshosan-jo",
    name: "古処山城",
    eraName: "古処山城（秋月城）",
    lat: 33.48361,
    lon: 130.72556,
    tile: { x: 37, y: 192 },
    eraVerdict: "fits",
    eraHouse: "秋月氏",
    kamon: null,
    sources: [
      "http://ja.wikipedia.org/wiki/古処山城",
      "http://ja.wikipedia.org/wiki/古処山",
    ],
    note: "筑前朝倉、標高859.5mの古処山頂の秋月氏の本城。弘治3年（1557）に大友氏の猛攻で陥落し秋月文種が自害、次男種実が毛利氏のもとから復帰して最盛期を築いた。江戸期の秋月陣屋（1624）は時代不適合で対象外。座標は古処山山頂位置。",
  },
  {
    castleId: "takasu-jo",
    name: "高祖城",
    eraName: "高祖城（高祖山城・原田城）",
    lat: 33.54833,
    lon: 130.26861,
    tile: { x: 21, y: 189 },
    eraVerdict: "fits",
    eraHouse: "原田氏",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/高祖山",
      "http://ja.wikipedia.org/wiki/怡土城",
    ],
    note: "筑前怡土郡、標高416mの高祖山の山城で、古代怡土城の遺構を再利用して原田氏が築いた。糸島地方を治めた原田氏の本拠で、天正15年（1587）の九州征伐で開城・廃城。肥前方向への接続点になる。座標は高祖山山頂位置。",
  },
];

export const KYUSHU_NORTH_ROADS: readonly TokaiRoad[] = [
  { from: "櫛崎城", to: "門司城", kind: "prototype", note: "関門海峡の渡海接続試作。隣接タイルのため海タイル横断の扱いは地形生成後にCJと検証。史実街道とは主張しない。" },
  { from: "門司城", to: "馬ヶ岳城", kind: "prototype", note: "豊前海岸部の接続試作。史実街道とは主張しない。" },
  { from: "馬ヶ岳城", to: "立花山城", kind: "prototype", note: "豊前から筑前への海岸部接続試作。直線約17タイルと長く、中間城（宗像方向等）の要否はCJ判断。史実街道とは主張しない。" },
  { from: "馬ヶ岳城", to: "長岩城", kind: "prototype", note: "豊前北部から南部への接続試作。史実街道とは主張しない。" },
  { from: "立花山城", to: "宝満山城", kind: "prototype", note: "筑前北東部から大宰府方向への接続試作。史実街道とは主張しない。" },
  { from: "宝満山城", to: "古処山城", kind: "prototype", note: "大宰府方向から朝倉への接続試作。史実街道とは主張しない。" },
  { from: "宝満山城", to: "高祖城", kind: "prototype", note: "筑前中部から糸島への接続試作。史実街道とは主張しない。" },
  { from: "古処山城", to: "長岩城", kind: "prototype", note: "朝倉から豊前南部への山間接続試作。史実街道とは主張しない。" },
];

export interface KyushuNorthPlanIssues {
  duplicateTiles: string[];
  tooClosePairs: string[];
  edgeViolations: string[];
  disconnected: string[];
}

/** Structural checks CJ can re-run: unique tiles, >=6-tile spacing,
 *  >=12-tile border margin, and every candidate connected (via the
 *  road graph) to at least one existing anchor. Terrain land/water
 *  and road tile paths cannot be checked until generation. */
export function checkKyushuNorthPlan(
  candidates: readonly KyushuNorthCandidate[] = KYUSHU_NORTH_CANDIDATES,
  roads: readonly TokaiRoad[] = KYUSHU_NORTH_ROADS,
): KyushuNorthPlanIssues {
  const ext = KYUSHU_NORTH_TERRAIN_EXTENSION;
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
  const reached = new Set<string>(KYUSHU_NORTH_ANCHORS.map((a) => a.name));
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
