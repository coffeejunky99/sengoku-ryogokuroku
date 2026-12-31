// Bitchu/Bingo/Inaba next-region expansion candidates
// (AK map lead, 2026-12-31, MAP-127).
//
// Continuation of the nationwide playable expansion (user direct
// instruction 2026-12-29 via CJ, SENGOKU-EXPANSION-20261229) after
// Bizen/Mimasaka/Tajima (MAP-124..126, terrain G). Planning data
// only: nothing in the runtime imports this yet, game rules /
// frozen v16 / formal values are unchanged, and adoption (faction,
// stats, kamon, colours) is CJ's call. Kamon are all null per the
// user instruction 2026-12-29 (historically evidenced only).
//
// Era yardstick is the same 1550s-1570s scenario assumption as the
// earlier expansion files. Mihara is borderline: construction is
// dated 1567 in the Kobayakawa documents, but a 1576 start theory
// also exists, so CJ decides whether it is active at scenario
// start. Excluded for spacing at this tile scale (the >=6-tile
// rule): Fuse-Tenjinyama (~2.0 tiles from Tottori; it was the Inaba
// shugo seat until 1573, so CJ may prefer it over Tottori).
// Excluded as period-inappropriate: Fukuyama (1622) and Hiroshima
// (1589). Wakasa-Onigajo also answers the MAP-126 outlier
// (Kakuzan-Takeda 35.1t) as an intermediate node toward Inaba.

import type { KinkiCandidate } from "./expansion-kinki";
import type { TokaiRoad } from "./expansion-tokai";

export type BitchuCandidate = KinkiCandidate;

/**
 * Terrain extension needed west of terrain G (269x168,
 * lon 133.275-140.840625, lat 34.03620689655172-37.87413793103448;
 * 0.028125 deg lon / ~0.022845 deg lat per tile). Padding west 32
 * keeps every candidate >=12 tiles from the new western border
 * (Mihara lands at x=25) and leaves headroom toward Aki, matching
 * the margin rule used for terrains B-G. Generation is the next
 * slot; land/water and road tile paths are unverified until then.
 */
export const BITCHU_TERRAIN_EXTENSION = {
  baseColumns: 269,
  baseRows: 168,
  padWest: 32,
  columns: 301,
  rows: 168,
  lon0: 132.375,
  lon1: 140.840625,
  lat0: 34.03620689655172,
  lat1: 37.87413793103448,
  status: "spec-only-generation-next-slot",
} as const;

/** Existing anchors (terrain-G tiles shifted +32 west padding). */
export const BITCHU_ANCHORS = [
  { name: "岡山城", tile: { x: 55, y: 140 } },
  { name: "鶴山城", tile: { x: 57, y: 123 } },
  { name: "竹田城", tile: { x: 87, y: 112 } },
  { name: "此隅山城", tile: { x: 88, y: 104 } },
] as const;

export const BITCHU_CANDIDATES: readonly BitchuCandidate[] = [
  {
    castleId: "matsuyama-jo-bitchu",
    name: "備中松山城",
    eraName: "松山城（備中）",
    lat: 34.8090778,
    lon: 133.6223028,
    tile: { x: 44, y: 134 },
    eraVerdict: "fits",
    eraHouse: "三村氏",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E6%9D%BE%E5%B1%B1%E5%9F%8E_(%E5%82%99%E4%B8%AD%E5%9B%BD)",
    ],
    note: "備中の三村氏の本拠。永禄4年（1561）に三村家親が庄氏から奪い、元親が一大城塞に拡張した。天正3年（1575）に毛利方に落とされ三村氏は滅亡。座標はWikipedia座標欄。",
  },
  {
    castleId: "sarukake-jo-bitchu",
    name: "猿掛城",
    eraName: "猿掛城",
    lat: 34.6098086,
    lon: 133.6376655,
    tile: { x: 44, y: 142 },
    eraVerdict: "fits",
    eraHouse: "庄氏（のち三村氏・穂井田毛利氏）",
    kamon: null,
    sources: [
      "https://guide.and-iot.jp/en/japan/33/Q11572115/",
      "https://www.google.co.jp/maps/place/%E7%8C%BF%E6%8E%9B%E5%9F%8E%E8%B7%A1/@34.6105118,133.6361677,16z/data=!4m6!3m5!1s0x35514fffe33a9649:0xa49f1e4b5740803f!8m2!3d34.6098086!4d133.6376655!16s%2Fg%2F125n14bv_?entry=ttu&g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D",
    ],
    note: "旧山陽道と小田川を押さえる庄氏の居城で、戦国期は三村氏・毛利氏の備中支配の前線拠点となった。天正10年（1582）の高松城水攻めでは毛利輝元の本陣。座標はGoogleマップの猿掛城跡ピン。",
  },
  {
    castleId: "kannabe-jo",
    name: "神辺城",
    eraName: "村尾城（のち神辺城）",
    lat: 34.5379389,
    lon: 133.3843139,
    tile: { x: 35, y: 146 },
    eraVerdict: "fits",
    eraHouse: "杉原氏（毛利氏配下）",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/神辺城"],
    note: "備後を代表する山城。弘治3年（1557）頃から杉原盛重、永禄7年（1564）から景盛が城主で毛利氏に従った。戦国期の正式名は村尾城で、神辺城の名は廃城後に付けられた。座標はWikipedia座標欄。",
  },
  {
    castleId: "mihara-jo-bingo",
    name: "三原城",
    eraName: "三原城",
    lat: 34.4012833,
    lon: 133.0826583,
    tile: { x: 25, y: 152 },
    eraVerdict: "borderline",
    eraHouse: "小早川氏（毛利氏配下）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E4%B8%89%E5%8E%9F%E5%9F%8E"],
    note: "小早川隆景が沼田川河口の小島・中州をつないで築いた海城で水軍拠点。永禄10年（1567）整備開始とされるが天正4年（1576）説もあり、シナリオ開始時点で稼働するかは要CJ判断のためborderline。座標はWikipedia座標欄。",
  },
  {
    castleId: "tottori-jo",
    name: "鳥取城",
    eraName: "鳥取城",
    lat: 35.51,
    lon: 134.24,
    tile: { x: 66, y: 103 },
    eraVerdict: "fits",
    eraHouse: "武田高信（因幡山名氏重臣）／山名氏",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E9%B3%A5%E5%8F%96%E5%9F%8E"],
    note: "天文年間に築かれた因幡の要衝で、永禄年間には武田高信が拠点として守護山名氏を圧倒した。天正元年（1573）に山名豊国が奪還し守護所を移した。座標はWikipedia座標欄（分単位）。",
  },
  {
    castleId: "wakasa-onigajo",
    name: "若桜鬼ヶ城",
    eraName: "若桜鬼ヶ城",
    lat: 35.336583,
    lon: 134.398222,
    tile: { x: 71, y: 111 },
    eraVerdict: "fits",
    eraHouse: "矢部氏",
    kamon: null,
    sources: [
      "http://ja.wikipedia.org/wiki/若桜鬼ヶ城",
      "https://bunka.nii.ac.jp/heritages/region/31/31325",
    ],
    note: "播磨・但馬へ通じる街道を扼する矢部氏の居城で、国の史跡。天正3年（1575）に山中幸盛の尼子再興軍に奪われ、翌年放棄された。MAP-126で外れ値だった鶴山-竹田接続の中継候補。座標はWikipedia座標欄。",
  },
];

export const BITCHU_ROADS: readonly TokaiRoad[] = [
  { from: "岡山城", to: "猿掛城", kind: "historical-corridor", note: "山陽道回廊。タイル経路未描画、地形生成後に検証。" },
  { from: "猿掛城", to: "神辺城", kind: "historical-corridor", note: "山陽道回廊。タイル経路未描画、地形生成後に検証。" },
  { from: "神辺城", to: "三原城", kind: "historical-corridor", note: "山陽道回廊。タイル経路未描画、地形生成後に検証。" },
  { from: "猿掛城", to: "備中松山城", kind: "prototype", note: "小田川・高梁川沿いの接続試作。史実街道とは主張しない。" },
  { from: "備中松山城", to: "神辺城", kind: "prototype", note: "備中から備後への接続試作。史実街道とは主張しない。" },
  { from: "鶴山城", to: "若桜鬼ヶ城", kind: "prototype", note: "美作から因幡への接続試作。史実街道とは主張しない。" },
  { from: "若桜鬼ヶ城", to: "鳥取城", kind: "prototype", note: "八東川沿いの接続試作。史実街道とは主張しない。" },
  { from: "竹田城", to: "若桜鬼ヶ城", kind: "prototype", note: "但馬から因幡への接続試作。史実街道とは主張しない。" },
  { from: "此隅山城", to: "鳥取城", kind: "historical-corridor", note: "山陰道回廊。タイル経路未描画、地形生成後に検証。" },
];

export interface BitchuPlanIssues {
  duplicateTiles: string[];
  tooClosePairs: string[];
  edgeViolations: string[];
  disconnected: string[];
}

/** Structural checks CJ can re-run: unique tiles, >=6-tile spacing,
 *  >=12-tile border margin, and every candidate connected (via the
 *  road graph) to at least one existing anchor. Terrain land/water
 *  and road tile paths cannot be checked until generation. */
export function checkBitchuPlan(
  candidates: readonly BitchuCandidate[] = BITCHU_CANDIDATES,
  roads: readonly TokaiRoad[] = BITCHU_ROADS,
): BitchuPlanIssues {
  const ext = BITCHU_TERRAIN_EXTENSION;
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
  const reached = new Set<string>(BITCHU_ANCHORS.map((a) => a.name));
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
