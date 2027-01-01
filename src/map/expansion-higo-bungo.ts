// Higo/Bungo next-region expansion candidates
// (AK map lead, 2027-01-01, MAP-144).
//
// Continuation of the nationwide playable expansion (user direct
// instruction 2026-12-29 via CJ, SENGOKU-EXPANSION-20261229) after
// Hizen/Chikugo (MAP-140..143, terrain L). Planning data only:
// nothing in the runtime imports this yet, game rules / frozen v16 /
// formal values are unchanged, and adoption (faction, stats, kamon,
// colours) is CJ's call. Kamon are all null per the user instruction
// 2026-12-29 (historically evidenced only).
//
// Era yardstick is the same 1550s-1570s scenario assumption as the
// earlier expansion files. Two famous names are deliberately given
// their medieval forms: Kumamoto is adopted as Kumamoto (隈本城,
// Jo house; the Kato rebuild and the 1607 rename to 熊本 are later,
// and the coordinate is the modern castle site on the same
// Chausuyama hill, so the exact medieval bailey position is
// unverified at sub-tile level), and Uto is adopted as Uto-kojo
// (宇土古城, Nawa house; the Konishi castle of 1588 is later and
// ~500 m east, same tile). Usuki (1562, Otomo Sorin) sits right at
// the scenario edge but is the Otomo seat, so it is kept as
// borderline rather than excluded. Kumamoto-Uto spacing is only
// ~6.3 tiles, just above the >=6 rule; CJ may drop one if the
// northern-Higo density is too high.

import type { KinkiCandidate } from "./expansion-kinki";
import type { TokaiRoad } from "./expansion-tokai";

export type HigoBungoCandidate = KinkiCandidate;

/**
 * Terrain extension needed south of terrain L (405x248,
 * lon 129.45-140.840625, lat 32.20862068965518-37.87413793103448;
 * 0.028125 deg lon / ~0.022845 deg lat per tile). Hitoyoshi and
 * Minamata project onto the last rows of L, so padding south 24
 * keeps every candidate >=12 tiles from the new south border
 * (smallest margin: Minamata, 23 tiles) and leaves headroom
 * toward Satsuma/Hyuga. Generation is the next slot; land/water
 * and road tile paths are unverified until then.
 */
export const HIGO_BUNGO_TERRAIN_EXTENSION = {
  baseColumns: 405,
  baseRows: 248,
  padWest: 0,
  padSouth: 24,
  columns: 405,
  rows: 272,
  lon0: 129.45,
  lon1: 140.840625,
  lat0: 31.660344827586215,
  lat1: 37.87413793103448,
  status: "spec-only-generation-next-slot",
} as const;

/** Existing anchors (terrain-L tiles, no west padding this time). */
export const HIGO_BUNGO_ANCHORS = [
  { name: "柳川城", tile: { x: 33, y: 206 } },
  { name: "日野江城", tile: { x: 28, y: 228 } },
  { name: "古処山城", tile: { x: 45, y: 192 } },
] as const;

export const HIGO_BUNGO_CANDIDATES: readonly HigoBungoCandidate[] = [
  {
    castleId: "kumamoto-jo-higo",
    name: "隈本城",
    eraName: "隈本城（千葉城）",
    lat: 32.806028,
    lon: 130.7058972,
    tile: { x: 44, y: 221 },
    eraVerdict: "fits",
    eraHouse: "城氏（大友氏傘下）",
    kamon: null,
    sources: ["https://www.weblio.jp/content/%E9%9A%88%E6%9C%AC%E5%9F%8E"],
    note: "肥後飽田郡、茶臼山丘陵の中世城郭。大永・享禄年間に鹿子木親員が築き、1550年に大友義鎮が城親冬を入れて以後は城氏が居城とした。近世熊本城は加藤清正の改築・1607年改名で時代外のため中世名で採用。座標は現熊本城の座標欄で、隈本城の正確な曲輪位置はタイル未満では未確認。",
  },
  {
    castleId: "uto-kojo",
    name: "宇土古城",
    eraName: "宇土古城（西岡台・名和城）",
    lat: 32.679444,
    lon: 130.653056,
    tile: { x: 42, y: 227 },
    eraVerdict: "fits",
    eraHouse: "名和氏（宇土名和氏）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E5%AE%87%E5%9C%9F%E5%9F%8E"],
    note: "肥後宇土郡西岡台の中世城郭。1504年頃に名和顕忠が入り、宇土名和氏が約80年間城主を務めた。近世宇土城は1588年に小西行長が東へ築いた別城で時代外のため古城で採用（座標は近世城の座標欄、同一タイル）。隈本城とは約6.3タイルと近接し、取捨はCJ判断。",
  },
  {
    castleId: "shiki-jo",
    name: "志岐城",
    eraName: "志岐城",
    lat: 32.50275,
    lon: 130.05864,
    tile: { x: 21, y: 235 },
    eraVerdict: "fits",
    eraHouse: "志岐氏（天草五人衆）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E5%BF%97%E5%B2%90%E5%9F%8E"],
    note: "肥後天草郡苓北、天草五人衆の一角・志岐氏の居城。志岐鎮経（麟泉）の頃に全盛期を迎え、1566年には天草最初のキリスト教伝来地となった。島嶼部のため接続は海越えの扱いを地形生成後にCJと検証。座標はWikipedia座標欄。",
  },
  {
    castleId: "hitoyoshi-jo",
    name: "人吉城",
    eraName: "人吉城",
    lat: 32.211083,
    lon: 130.7664917,
    tile: { x: 46, y: 247 },
    eraVerdict: "fits",
    eraHouse: "相良氏",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E4%BA%BA%E5%90%89%E5%9F%8E"],
    note: "肥後球磨郡、球磨川南岸の平山城。鎌倉時代以来相良氏が在城し、戦国時代に球磨地方を統一した。南は島津・北原、北は名和・大友に挟まれる要衝。座標はWikipedia座標欄。",
  },
  {
    castleId: "minamata-jo",
    name: "水俣城",
    eraName: "水俣城（陣内城）",
    lat: 32.208056,
    lon: 130.414806,
    tile: { x: 34, y: 248 },
    eraVerdict: "fits",
    eraHouse: "相良氏（上村氏ら城代）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E6%B0%B4%E4%BF%A3%E5%9F%8E"],
    note: "肥後葦北郡の中世丘城。1460年に相良氏が支配下に入れ、1559年に菱刈氏へ落城、翌1560年に返還された薩摩境目の城。座標はWikipedia座標欄。",
  },
  {
    castleId: "tsunomure-jo",
    name: "角牟礼城",
    eraName: "角牟礼城",
    lat: 33.309361,
    lon: 131.1545,
    tile: { x: 60, y: 199 },
    eraVerdict: "fits",
    eraHouse: "玖珠郡衆・森氏（大友氏傘下）",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/角牟礼城"],
    note: "豊後玖珠郡、角埋山（576m）の山城で国指定史跡。豊前へ抜ける交通の要衝で、戦国時代に大内・大友の争いの中で補強され、1586年の島津軍侵攻でも落城しなかった。座標はWikipedia座標欄。",
  },
  {
    castleId: "oka-jo-bungo",
    name: "岡城",
    eraName: "岡城（臥牛城・豊後竹田城）",
    lat: 32.969217,
    lon: 131.408069,
    tile: { x: 69, y: 214 },
    eraVerdict: "fits",
    eraHouse: "志賀氏（大友氏重臣）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E5%B2%A1%E5%9F%8E_(%E8%B1%8A%E5%BE%8C%E5%9B%BD)"],
    note: "豊後直入郡竹田、天神山（325m）の山城。大友氏一族の志賀氏が居城とし、1586年には志賀親次が島津軍を三度撃退した。現存の高石垣は1594年入城の中川氏時代の改修。座標はWikipedia座標欄。",
  },
  {
    castleId: "usuki-jo",
    name: "臼杵城",
    eraName: "臼杵城（丹生島城）",
    lat: 33.1218306,
    lon: 131.8041028,
    tile: { x: 83, y: 208 },
    eraVerdict: "borderline",
    eraHouse: "大友氏（大友義鎮）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E8%87%BC%E6%9D%B5%E5%9F%8E"],
    note: "豊後臼杵湾の丹生島に大友義鎮（宗麟）が築いた海城で、通説では永禄5年（1562）築城・移転、実際は1557年前後から拠点を移していた可能性が指摘される。大友氏の本拠として時代境界だが採用候補に残し、最終判断はCJ。座標はWikipedia座標欄。",
  },
];

export const HIGO_BUNGO_ROADS: readonly TokaiRoad[] = [
  { from: "柳川城", to: "隈本城", kind: "prototype", note: "筑後南部から肥後北部への接続試作。史実街道とは主張しない。" },
  { from: "隈本城", to: "宇土古城", kind: "prototype", note: "肥後中部の近接接続試作（約6.3タイル）。史実街道とは主張しない。" },
  { from: "日野江城", to: "志岐城", kind: "prototype", note: "島原半島から天草への接続試作。海越えの扱いは地形生成後にCJと検証。史実街道とは主張しない。" },
  { from: "宇土古城", to: "人吉城", kind: "prototype", note: "宇土から球磨への接続試作。直線約20タイルと長く、中間城（八代方向等）の要否はCJ判断。史実街道とは主張しない。" },
  { from: "人吉城", to: "水俣城", kind: "prototype", note: "球磨から葦北への接続試作。史実街道とは主張しない。" },
  { from: "古処山城", to: "角牟礼城", kind: "prototype", note: "朝倉から玖珠への接続試作。史実街道とは主張しない。" },
  { from: "角牟礼城", to: "岡城", kind: "prototype", note: "玖珠から竹田への接続試作。史実街道とは主張しない。" },
  { from: "岡城", to: "臼杵城", kind: "prototype", note: "竹田から臼杵への接続試作。史実街道とは主張しない。" },
  { from: "隈本城", to: "岡城", kind: "prototype", note: "肥後から豊後への接続試作。直線約26タイルと長く、中間城（阿蘇方向等）の要否はCJ判断。史実街道とは主張しない。" },
];

export interface HigoBungoPlanIssues {
  duplicateTiles: string[];
  tooClosePairs: string[];
  edgeViolations: string[];
  disconnected: string[];
}

/** Structural checks CJ can re-run: unique tiles, >=6-tile spacing,
 *  >=12-tile border margin, and every candidate connected (via the
 *  road graph) to at least one existing anchor. Terrain land/water
 *  and road tile paths cannot be checked until generation. */
export function checkHigoBungoPlan(
  candidates: readonly HigoBungoCandidate[] = HIGO_BUNGO_CANDIDATES,
  roads: readonly TokaiRoad[] = HIGO_BUNGO_ROADS,
): HigoBungoPlanIssues {
  const ext = HIGO_BUNGO_TERRAIN_EXTENSION;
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
  const reached = new Set<string>(HIGO_BUNGO_ANCHORS.map((a) => a.name));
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
