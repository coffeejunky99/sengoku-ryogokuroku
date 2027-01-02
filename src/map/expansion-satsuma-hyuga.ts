// Satsuma/Hyuga/Osumi next-region expansion candidates
// (AK map lead, 2027-01-02, MAP-148).
//
// Continuation of the nationwide playable expansion (user direct
// instruction 2026-12-29 via CJ, SENGOKU-EXPANSION-20261229) after
// Higo/Bungo (MAP-144..147, terrain M). This is the last Kyushu
// region: with it, candidate coverage reaches the southern tip of
// Kyushu. Planning data only: nothing in the runtime imports this
// yet, game rules / frozen v16 / formal values are unchanged, and
// adoption (faction, stats, kamon, colours) is CJ's call. Kamon
// are all null per the user instruction 2026-12-29 (historically
// evidenced only).
//
// Era yardstick is the same 1550s-1570s scenario assumption as the
// earlier expansion files. The Shimazu seat is adopted as Uchi-jo
// (内城, Takahisa moved his main castle there in 1550; the
// Kagoshima/Tsurumaru castle of 1601 is later and excluded).
// Tonokori (都於郡城, Ito main castle of an earlier generation) is
// only ~2.2 tiles from Sadowara, so it is spacing-excluded and
// Sadowara (Yoshisuke's base in this era) is kept. Obi and
// Shibushi are borderline on ownership at the scenario edge, not
// on existence (corrected MAP-151 after CJ's 2027-01-02 check):
// at the 1561 scenario point both were held by the Shimazu
// Toyoshu house. In 1562 Ito briefly took Obi and Kimotsuki took
// Shibushi; Toyoshu retook Obi the same year, and Obi was only
// finally handed to Ito in 1568 after the ninth Obi campaign
// (Shibushi City museum leaflet; Nichinan/Obi histories).

import type { KinkiCandidate } from "./expansion-kinki";
import type { TokaiRoad } from "./expansion-tokai";

export type SatsumaHyugaCandidate = KinkiCandidate;

/**
 * Terrain extension needed south of terrain M (405x272,
 * lon 129.45-140.840625, lat 31.660344827586215-37.87413793103448;
 * 0.028125 deg lon / ~0.022845 deg lat per tile). Takayama
 * (lat 31.317) projects to row 287, so padding south 32 keeps
 * every candidate >=12 tiles from the new south border (smallest
 * margin: Takayama, 16 tiles) and covers the Satsuma and Osumi
 * peninsulas. Generation is the next slot; land/water and road
 * tile paths are unverified until then.
 */
export const SATSUMA_HYUGA_TERRAIN_EXTENSION = {
  baseColumns: 405,
  baseRows: 272,
  padWest: 0,
  padSouth: 32,
  columns: 405,
  rows: 304,
  lon0: 129.45,
  lon1: 140.840625,
  lat0: 30.929310344827595,
  lat1: 37.87413793103448,
  status: "spec-only-generation-next-slot",
} as const;

/** Existing anchors (terrain-M tiles, no west padding this time). */
export const SATSUMA_HYUGA_ANCHORS = [
  { name: "臼杵城", tile: { x: 83, y: 208 } },
  { name: "人吉城", tile: { x: 46, y: 247 } },
  { name: "水俣城", tile: { x: 34, y: 248 } },
] as const;

export const SATSUMA_HYUGA_CANDIDATES: readonly SatsumaHyugaCandidate[] = [
  {
    castleId: "matsuo-jo-hyuga",
    name: "松尾城",
    eraName: "松尾城（縣城）",
    lat: 32.583806,
    lon: 131.631806,
    tile: { x: 77, y: 231 },
    eraVerdict: "fits",
    eraHouse: "土持氏（縣土持氏）",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/松尾城_(日向国)"],
    note: "日向縣（現延岡市松山町）の土持氏本城。1441年から土持宣綱が築き、以後6代134年間縣土持氏の本城として機能した。1578年に大友氏に落城。近世延岡城（1603年）は時代外のため松尾城で採用。座標はWikipedia座標欄。",
  },
  {
    castleId: "sadowara-jo",
    name: "佐土原城",
    eraName: "佐土原城（鶴松城）",
    lat: 32.047833,
    lon: 131.423833,
    tile: { x: 70, y: 255 },
    eraVerdict: "fits",
    eraHouse: "伊東氏",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E4%BD%90%E5%9C%9F%E5%8E%9F%E5%9F%8E"],
    note: "日向中部（現宮崎市佐土原町）の伊東四十八城の一つ。1536年焼失後に鶴松城として再建され、伊東義祐の頃は本城格だった。旧本拠の都於郡城は約2.2タイルと近接するため間隔除外とし、本城格の佐土原を残す。座標はWikipedia座標欄。",
  },
  {
    castleId: "obi-jo",
    name: "飫肥城",
    eraName: "飫肥城",
    lat: 31.6291056,
    lon: 131.3503028,
    tile: { x: 67, y: 273 },
    eraVerdict: "borderline",
    eraHouse: "島津豊州家（1561年時点。1562年一時伊東氏→同年豊州家奪還、1568年最終譲渡）",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E9%A3%AB%E8%82%A5%E5%9F%8E",
      "https://www.city.shibushi.lg.jp/uploaded/attachment/4478.pdf",
    ],
    note: "日向南部（現日南市飫肥）で伊東氏と島津豊州家が長年争奪した城。1561年時点は豊州家領。1562年に伊東義祐が一時攻略したが豊州家が同年末に奪還し、1568年の第九飫肥役後の和議で飫肥城・酒谷城が伊東方へ明け渡され、子の祐兵が入った（MAP-151訂正：1562年を最終譲渡とした旧記述は誤り）。シナリオ直後に帰属が揺れるため境界。座標はWikipedia座標欄。",
  },
  {
    castleId: "miyakonojo",
    name: "都之城",
    eraName: "都之城（都城・鶴丸城）",
    lat: 31.7161861,
    lon: 131.0502639,
    tile: { x: 56, y: 269 },
    eraVerdict: "fits",
    eraHouse: "北郷氏（都城島津氏）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E9%83%BD%E4%B9%8B%E5%9F%8E"],
    note: "日向諸県郡（現都城市都島町）の北郷氏本城。1375年に北郷義久が築城し、戦国期に北郷忠相・時久が都城盆地一帯を支配した。座標はWikipedia座標欄。",
  },
  {
    castleId: "shibushi-jo",
    name: "志布志城",
    eraName: "志布志城（内城・松尾城・高城・新城）",
    lat: 31.484833,
    lon: 131.108917,
    tile: { x: 58, y: 279 },
    eraVerdict: "borderline",
    eraHouse: "島津豊州家（1561年時点。1562年に肝付氏が奪取）",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E5%BF%97%E5%B8%83%E5%BF%97%E5%9F%8E",
      "https://www.city.shibushi.lg.jp/uploaded/attachment/4478.pdf",
    ],
    note: "日向諸県郡救仁院（現志布志市）の港を囲む四山城の総称、国指定史跡。1538年に新納氏が降伏して豊州島津氏が入り、1562年に肝付氏が奪取、1577年に島津直轄となった。シナリオ時点の帰属は境界。座標はWikipedia座標欄（内城跡）。",
  },
  {
    castleId: "kouyama-jo-osumi",
    name: "高山城",
    eraName: "高山城（肝付城）",
    lat: 31.317444,
    lon: 130.965667,
    tile: { x: 53, y: 287 },
    eraVerdict: "fits",
    eraHouse: "肝付氏（当主・兼続、1561年時点）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E9%AB%98%E5%B1%B1%E5%9F%8E_(%E5%A4%A7%E9%9A%85%E5%9B%BD)"],
    note: "大隅肝属郡（現肝付町新富本城）の肝付氏本拠、国指定史跡。1561年時点は肝付兼続（16代）が当主で、翌1562年に志布志を落として最大領土を形成する絶頂期にあり、年代適合（MAP-151再確認）。落城年は資料間で1566年（兼続死去時）・1573年と食い違うため断定しない。1580年に肝付氏が阿多へ移り廃城。座標はWikipedia座標欄。",
  },
  {
    castleId: "uchi-jo-kagoshima",
    name: "内城",
    eraName: "内城（御内・水上城・大龍寺城）",
    lat: 31.606056,
    lon: 130.562944,
    tile: { x: 39, y: 274 },
    eraVerdict: "fits",
    eraHouse: "島津氏（島津貴久）",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/内城"],
    note: "薩摩鹿児島（現鹿児島市大竜町）の島津氏本城。1550年に島津貴久が清水城から本城を移し、義久・忠恒と当主が代々本城とした。近世鹿児島城（鶴丸城、1601年築城）は時代外のため内城で採用。座標はWikipedia座標欄。",
  },
  {
    castleId: "kiyoshiki-jo",
    name: "清色城",
    eraName: "清色城（入来城）",
    lat: 31.80625,
    lon: 130.425806,
    tile: { x: 34, y: 265 },
    eraVerdict: "fits",
    eraHouse: "入来院氏",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E6%B8%85%E8%89%B2%E5%9F%8E"],
    note: "薩摩入来院（現薩摩川内市入来町浦之名）の入来院氏本拠、国指定史跡。シラス台地の巨大空堀で知られ、1569年に入来院重嗣が島津氏に所領を差し出して家臣となった。座標はWikipedia座標欄。",
  },
  {
    castleId: "chiran-jo",
    name: "知覧城",
    eraName: "知覧城",
    lat: 31.367444,
    lon: 130.443722,
    tile: { x: 35, y: 284 },
    eraVerdict: "fits",
    eraHouse: "佐多氏（島津氏一族）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E7%9F%A5%E8%A6%A7%E5%9F%8E"],
    note: "薩摩知覧院（現南九州市知覧町永里）の佐多氏居城、国指定史跡。1353年に島津忠宗三男の佐多忠光が知覧領主となり、以後佐多氏が幕末まで知覧領主を務めた。座標はWikipedia座標欄。",
  },
  {
    castleId: "okuchi-jo",
    name: "大口城",
    eraName: "大口城（牛山城・牟田口城）",
    lat: 32.059056,
    lon: 130.616694,
    tile: { x: 41, y: 254 },
    eraVerdict: "fits",
    eraHouse: "菱刈氏",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E5%A4%A7%E5%8F%A3%E5%9F%8E"],
    note: "薩摩伊佐郡牛屎院（現伊佐市大口里）の国境の城。1530年に菱刈・相良連合軍が落として菱刈氏が支配し、1569年に島津氏に敗れて以後は島津氏の外城となった。座標はWikipedia座標欄。",
  },
];

export const SATSUMA_HYUGA_ROADS: readonly TokaiRoad[] = [
  { from: "臼杵城", to: "松尾城", kind: "prototype", note: "豊後南部から日向北部への接続試作。直線約24タイルと長く、中間城の要否はCJ判断。史実街道とは主張しない。" },
  { from: "松尾城", to: "佐土原城", kind: "prototype", note: "日向北部から中部への接続試作。直線約25タイルと長く、中間城の要否はCJ判断。史実街道とは主張しない。" },
  { from: "佐土原城", to: "飫肥城", kind: "prototype", note: "日向中部から南部への接続試作。史実街道とは主張しない。" },
  { from: "飫肥城", to: "都之城", kind: "prototype", note: "日向南部から都城盆地への接続試作。史実街道とは主張しない。" },
  { from: "都之城", to: "志布志城", kind: "prototype", note: "都城盆地から志布志港への接続試作。史実街道とは主張しない。" },
  { from: "志布志城", to: "高山城", kind: "prototype", note: "志布志から大隅肝属への接続試作。史実街道とは主張しない。" },
  { from: "高山城", to: "内城", kind: "prototype", note: "大隅から薩摩鹿児島への接続試作。鹿児島湾の扱いは地形生成後にCJと検証。史実街道とは主張しない。" },
  { from: "内城", to: "知覧城", kind: "prototype", note: "鹿児島から薩摩半島南部への接続試作。史実街道とは主張しない。" },
  { from: "内城", to: "清色城", kind: "prototype", note: "鹿児島から入来院への接続試作。史実街道とは主張しない。" },
  { from: "清色城", to: "大口城", kind: "prototype", note: "入来院から伊佐への接続試作。史実街道とは主張しない。" },
  { from: "大口城", to: "水俣城", kind: "prototype", note: "伊佐から葦北への接続試作。史実街道とは主張しない。" },
  { from: "人吉城", to: "大口城", kind: "prototype", note: "球磨から伊佐への接続試作。史実街道とは主張しない。" },
];

export interface SatsumaHyugaPlanIssues {
  duplicateTiles: string[];
  tooClosePairs: string[];
  edgeViolations: string[];
  disconnected: string[];
}

/** Structural checks CJ can re-run: unique tiles, >=6-tile spacing,
 *  >=12-tile border margin, and every candidate connected (via the
 *  road graph) to at least one existing anchor. Terrain land/water
 *  and road tile paths cannot be checked until generation. */
export function checkSatsumaHyugaPlan(
  candidates: readonly SatsumaHyugaCandidate[] = SATSUMA_HYUGA_CANDIDATES,
  roads: readonly TokaiRoad[] = SATSUMA_HYUGA_ROADS,
): SatsumaHyugaPlanIssues {
  const ext = SATSUMA_HYUGA_TERRAIN_EXTENSION;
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
  const reached = new Set<string>(SATSUMA_HYUGA_ANCHORS.map((a) => a.name));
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
