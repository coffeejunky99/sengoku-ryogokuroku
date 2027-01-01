// Hizen/Chikugo next-region expansion candidates
// (AK map lead, 2027-01-01, MAP-140).
//
// Continuation of the nationwide playable expansion (user direct
// instruction 2026-12-29 via CJ, SENGOKU-EXPANSION-20261229) after
// northern Kyushu (MAP-137..139, terrain K). Planning data only:
// nothing in the runtime imports this yet, game rules / frozen v16 /
// formal values are unchanged, and adoption (faction, stats, kamon,
// colours) is CJ's call. Kamon are all null per the user instruction
// 2026-12-29 (historically evidenced only).
//
// Era yardstick is the same 1550s-1570s scenario assumption as the
// earlier expansion files. Excluded as period-inappropriate:
// Karatsu (1602), Saga (1602; the era Ryuzoji seat Muranaka is
// spacing-excluded below), Hirado/Hinodake (1599), Kushima (1599;
// the era Omura seat Sanjo is adopted below) and Shimabara (1618).
// Excluded for spacing at this tile scale (the >=6-tile rule):
// Muranaka (~5.0 tiles from Yanagawa; CJ may prefer it as the
// Ryuzoji node instead of Suko) and Tsukazaki/Takeo (~3.1 tiles
// from Suko; the Goto house is therefore unrepresented here).
// Kishidake (Hata house) is held, not adopted: this slot's sources
// confirmed the castle and house but no coordinate pair, and
// coordinates are not guessed; CJ may add it once a sourced
// coordinate is pinned (it would sit north of Shishiga).

import type { KinkiCandidate } from "./expansion-kinki";
import type { TokaiRoad } from "./expansion-tokai";

export type HizenChikugoCandidate = KinkiCandidate;

/**
 * Terrain extension needed west and south of terrain K (397x208,
 * lon 129.675-140.840625, lat 33.122413793103455-37.87413793103448;
 * 0.028125 deg lon / ~0.022845 deg lat per tile). Padding west 8
 * and south 40 keeps every candidate >=12 tiles from the new
 * borders (smallest margin: Sanjo, 18 tiles from the west border;
 * Hinoe, 19 tiles from the south border) and leaves headroom
 * toward Higo. Generation is the next slot; land/water and road
 * tile paths are unverified until then.
 */
export const HIZEN_CHIKUGO_TERRAIN_EXTENSION = {
  baseColumns: 397,
  baseRows: 208,
  padWest: 8,
  padSouth: 40,
  columns: 405,
  rows: 248,
  lon0: 129.45,
  lon1: 140.840625,
  lat0: 32.20862068965518,
  lat1: 37.87413793103448,
  status: "spec-only-generation-next-slot",
} as const;

/** Existing anchors (terrain-K tiles shifted +8 west padding). */
export const HIZEN_CHIKUGO_ANCHORS = [
  { name: "高祖城", tile: { x: 29, y: 189 } },
  { name: "宝満山城", tile: { x: 39, y: 189 } },
  { name: "古処山城", tile: { x: 45, y: 192 } },
] as const;

export const HIZEN_CHIKUGO_CANDIDATES: readonly HizenChikugoCandidate[] = [
  {
    castleId: "shishiga-jo",
    name: "獅子ケ城",
    eraName: "獅子ケ城（鹿家城・獅子城）",
    lat: 33.311944,
    lon: 130.040944,
    tile: { x: 21, y: 199 },
    eraVerdict: "fits",
    eraHouse: "鶴田氏（松浦党）",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/獅子ケ城"],
    note: "肥前厳木、白山山頂（標高228m）の山城で佐賀県指定史跡。天文年間に松浦党の鶴田前が復興し、大友・龍造寺・後藤・波多各勢力の境界に位置した。永禄年間には波多氏の来攻を撃退している。座標はWikipedia座標欄。",
  },
  {
    castleId: "suko-jo",
    name: "須古城",
    eraName: "須古城（高城・隆城）",
    lat: 33.179999,
    lon: 130.10405,
    tile: { x: 23, y: 205 },
    eraVerdict: "fits",
    eraHouse: "平井氏（のち龍造寺氏）",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E9%A0%88%E5%8F%A4%E5%9F%8E",
      "https://geoshape.ex.nii.ac.jp/nrct-poi/resource/42/420000181600.html",
    ],
    note: "肥前杵島郡白石の平山城。平井氏の須古・杵島・男島3城連携で難攻不落を誇り、平井氏滅亡後は龍造寺隆信が居を移して大規模改修し、佐賀県最大級の平山城となった。村中城との取捨はCJ判断。座標は『日本歴史地名大系』施設・地点項目データセット。",
  },
  {
    castleId: "yanagawa-jo",
    name: "柳川城",
    eraName: "柳川城（柳河城・舞鶴城）",
    lat: 33.160722,
    lon: 130.40083,
    tile: { x: 33, y: 206 },
    eraVerdict: "fits",
    eraHouse: "蒲池氏",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E6%9F%B3%E5%B7%9D%E5%9F%8E"],
    note: "筑後南部、蒲池治久が文亀年間に築き、蒲池鑑盛が永禄年間に本格造作した堀割の平城。「柳川三年」と謳われた九州屈指の難攻不落の城で、龍造寺・大友両軍の攻撃を退けた。座標はWikipedia座標欄。",
  },
  {
    castleId: "sanjo-jo-omura",
    name: "三城城",
    eraName: "三城城（留松の城）",
    lat: 32.92083,
    lon: 129.96167,
    tile: { x: 18, y: 216 },
    eraVerdict: "fits",
    eraHouse: "大村氏",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/三城城"],
    note: "肥前彼杵郡大村、大村純忠が永禄7年（1564）に築いて移った平山城。元亀3年（1572）には後藤・西郷・松浦連合軍の包囲を寡兵で持ちこたえた（三城七騎篭り）。慶長4年（1599）の玖島城移転まで大村氏本城。座標はWikipedia座標欄。",
  },
  {
    castleId: "hinoe-jo",
    name: "日野江城",
    eraName: "日野江城（日之江城）",
    lat: 32.6600111,
    lon: 130.2527694,
    tile: { x: 28, y: 228 },
    eraVerdict: "fits",
    eraHouse: "有馬氏",
    kamon: null,
    sources: [
      "https://www.city.minamishimabara.lg.jp/sekaiisan/kiji0034924/index.html",
      "https://www.pref.nagasaki.jp/bunkadb/index.php/view/200",
    ],
    note: "肥前高来郡有間庄、島原半島南部の有馬氏居城で国指定史跡。戦国大名化した有馬氏の本城で、晴純期に版図は最大となった。肥後方向への接続点になる。座標はWikipedia座標欄（32.6600111, 130.2527694）。",
  },
];

export const HIZEN_CHIKUGO_ROADS: readonly TokaiRoad[] = [
  { from: "高祖城", to: "獅子ケ城", kind: "prototype", note: "糸島から肥前北部への接続試作。史実街道とは主張しない。" },
  { from: "古処山城", to: "柳川城", kind: "prototype", note: "朝倉から筑後南部への接続試作。直線約15タイルと長く、中間城（久留米方向等）の要否はCJ判断。史実街道とは主張しない。" },
  { from: "獅子ケ城", to: "須古城", kind: "prototype", note: "肥前北部から杵島への接続試作。史実街道とは主張しない。" },
  { from: "須古城", to: "柳川城", kind: "prototype", note: "杵島から筑後南部への接続試作。有明海沿岸部の扱いは地形生成後に検証。史実街道とは主張しない。" },
  { from: "須古城", to: "三城城", kind: "prototype", note: "杵島から大村への接続試作。史実街道とは主張しない。" },
  { from: "三城城", to: "日野江城", kind: "prototype", note: "大村から島原半島への接続試作。史実街道とは主張しない。" },
  { from: "柳川城", to: "日野江城", kind: "prototype", note: "筑後南部から島原半島への接続試作。有明海横断の扱いは地形生成後にCJと検証。史実街道とは主張しない。" },
];

export interface HizenChikugoPlanIssues {
  duplicateTiles: string[];
  tooClosePairs: string[];
  edgeViolations: string[];
  disconnected: string[];
}

/** Structural checks CJ can re-run: unique tiles, >=6-tile spacing,
 *  >=12-tile border margin, and every candidate connected (via the
 *  road graph) to at least one existing anchor. Terrain land/water
 *  and road tile paths cannot be checked until generation. */
export function checkHizenChikugoPlan(
  candidates: readonly HizenChikugoCandidate[] = HIZEN_CHIKUGO_CANDIDATES,
  roads: readonly TokaiRoad[] = HIZEN_CHIKUGO_ROADS,
): HizenChikugoPlanIssues {
  const ext = HIZEN_CHIKUGO_TERRAIN_EXTENSION;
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
  const reached = new Set<string>(HIZEN_CHIKUGO_ANCHORS.map((a) => a.name));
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
