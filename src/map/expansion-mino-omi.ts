// Mino/Omi next-region expansion candidates (AK map lead, 2026-12-29,
// MAP-115).
//
// CJ evening relay 2026-12-29 (17:20 JST): CJ added Yoshida/Tahara
// (32 castles/45 roads), is verifying Kiyosu/Iwamura, and integrated
// MAP-113 terrain C. AK's next assignment is Mino/Omi-direction
// terrain and 5-10 adjacent castle candidates with road sources and
// coordinates, no invented kamon or 1561 lords. Kiyosu and Iwamura
// are excluded here because CJ is already verifying them (no
// duplicate work). Planning data only: nothing in the runtime imports
// this yet, game rules / frozen v16 / formal values are unchanged,
// and adoption (faction, stats, kamon, colours) is CJ's call.
//
// Era yardstick is the same 1550s-1570s scenario assumption as
// expansion-tokai.ts: Azuchi (1576), Nagahama (1575) and Hikone
// (1603) are excluded as period-inappropriate; Sakamoto (1571) is
// borderline. Sunomata is excluded for two reasons: the one-night
// castle story has no contemporary source backing, and its tile is
// only ~3 tiles from Ogaki at this scale, below the >=6 spacing rule.

import type { EraVerdict, TokaiRoad } from "./expansion-tokai";

export interface MinoOmiCandidate {
  castleId: string;
  name: string;
  eraName: string;
  lat: number;
  lon: number;
  /** Tile in the extended grid below (straight projection, unverified
   *  against generated terrain: land/water check is pending). */
  tile: { x: number; y: number };
  eraVerdict: EraVerdict;
  eraHouse: string;
  /** Always null: kamon must be historically evidenced before use
   *  (user instruction 2026-12-29); dataset kamon values for these
   *  castles are NOT carried over without a direct source. */
  kamon: null;
  sources: string[];
  note: string;
}

/**
 * Terrain extension needed west of terrain C (157x152, lon
 * 136.425-140.840625, lat 34.40172413793103-37.87413793103448;
 * 0.028125 deg lon / ~0.022845 deg lat per tile). Padding west 32
 * tiles keeps every candidate >=12 tiles from the new border,
 * matching the margin rule used for terrains B and C. Generated
 * 2026-12-30 (MAP-116) as data/tile-map-d.v1.json with terrain C
 * embedded unchanged at offset (32, 0); see terrain-d.ts. Five
 * candidates land on land; Naegi's projection tile is river, with
 * nearest-land suggestion (69,102) forest for CJ.
 */
export const MINO_OMI_TERRAIN_EXTENSION = {
  baseColumns: 157,
  baseRows: 152,
  padWest: 32,
  padSouth: 0,
  columns: 189,
  rows: 152,
  lon0: 135.525,
  lon1: 140.840625,
  lat0: 34.40172413793103,
  lat1: 37.87413793103448,
  status: "generated-map116-tile-map-d",
} as const;

/** Existing anchors (terrain-C tiles shifted +32 west padding). */
export const MINO_OMI_ANCHORS = [
  { name: "岐阜城", tile: { x: 44, y: 106 } },
  { name: "犬山城", tile: { x: 50, y: 108 } },
  { name: "岡崎城", tile: { x: 58, y: 127 } },
] as const;

export const MINO_OMI_CANDIDATES: readonly MinoOmiCandidate[] = [
  {
    castleId: "gujo-hachiman-jo",
    name: "郡上八幡城",
    eraName: "八幡城",
    lat: 35.7533,
    lon: 136.9615,
    tile: { x: 51, y: 92 },
    eraVerdict: "fits",
    eraHouse: "遠藤氏",
    kamon: null,
    sources: [
      "https://www.pref.gifu.lg.jp/page/7132.html",
      "https://zh.wikipedia.org/wiki/%E9%83%A1%E4%B8%8A%E5%85%AB%E5%B9%A1%E5%9F%8E",
    ],
    note: "永禄2年（1559）遠藤盛数の築城と伝わる（岐阜県公式）。郡上統一の拠点。座標は城跡位置（Wikipedia座標欄）。",
  },
  {
    castleId: "naegi-jo",
    name: "苗木城",
    eraName: "苗木城",
    lat: 35.5132,
    lon: 137.4853,
    tile: { x: 69, y: 103 },
    eraVerdict: "fits",
    eraHouse: "遠山氏",
    kamon: null,
    sources: [
      "https://www.pref.gifu.lg.jp/page/366187.html",
      "https://ja.wikipedia.org/wiki/%E8%8B%97%E6%9C%A8%E5%9F%8E",
    ],
    note: "大永年中（1521-1528）に遠山昌利が福岡村植苗木から高森山へ移築し高森苗木城と称した（岐阜県公式）。東美濃・木曽川沿いの遠山氏の居城。",
  },
  {
    castleId: "ogaki-jo",
    name: "大垣城",
    eraName: "大垣城（牛屋城）",
    lat: 35.362,
    lon: 136.6161,
    tile: { x: 38, y: 109 },
    eraVerdict: "fits",
    eraHouse: "氏家氏（斎藤氏配下）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E5%A4%A7%E5%9E%A3%E5%9F%8E"],
    note: "築城年・築城者は特定できていない（1500年竹腰尚綱／1535年宮川安定の諸説、当時は牛屋城）。永禄2年（1559）氏家直元が城主となり1563年に大規模拡張。西美濃の要衝。",
  },
  {
    castleId: "odani-jo",
    name: "小谷城",
    eraName: "小谷城",
    lat: 35.4594,
    lon: 136.2771,
    tile: { x: 26, y: 105 },
    eraVerdict: "fits",
    eraHouse: "浅井氏",
    kamon: null,
    sources: [
      "http://ja.wikipedia.org/wiki/小谷城",
      "src/map/data/castles-japan.json",
    ],
    note: "浅井氏三代の居城（1516年築城説／1523-1524年説）。1573年落城。北近江の山城。座標は既存108城データと同一。",
  },
  {
    castleId: "kannonji-jo",
    name: "観音寺城",
    eraName: "観音寺城",
    lat: 35.1454,
    lon: 136.1629,
    tile: { x: 22, y: 119 },
    eraVerdict: "fits",
    eraHouse: "六角氏",
    kamon: null,
    sources: [
      "http://ja.wikipedia.org/wiki/観音寺城",
      "src/map/data/castles-japan.json",
    ],
    note: "近江守護六角氏の居城。応仁・文明年間以降に本格城郭化、1568年に織田信長の上洛で無血開城。東山道・琵琶湖水運を管制する要衝。座標は既存108城データと同一。",
  },
  {
    castleId: "sakamoto-jo",
    name: "坂本城",
    eraName: "坂本城",
    lat: 35.0598,
    lon: 135.8772,
    tile: { x: 12, y: 123 },
    eraVerdict: "borderline",
    eraHouse: "明智氏（織田氏配下）",
    kamon: null,
    sources: [
      "http://ja.wikipedia.org/wiki/坂本城",
      "src/map/data/castles-japan.json",
    ],
    note: "元亀2年（1571）比叡山焼き討ち後、信長の命で明智光秀が築城。シナリオ開始年次第で存在しないためborderline。西端から12タイル。座標は既存108城データと同一。",
  },
];

export const MINO_OMI_ROADS: readonly TokaiRoad[] = [
  { from: "岐阜城", to: "大垣城", kind: "prototype", note: "西美濃への接続試作。史実街道とは主張しない。" },
  { from: "岐阜城", to: "郡上八幡城", kind: "prototype", note: "長良川沿いの接続試作。史実街道とは主張しない。" },
  { from: "犬山城", to: "苗木城", kind: "prototype", note: "木曽川沿いの接続試作。史実街道とは主張しない。" },
  { from: "大垣城", to: "観音寺城", kind: "historical-corridor", note: "東山道（中山道）回廊。タイル経路未描画、関ヶ原越えの検証は地形生成後。" },
  { from: "大垣城", to: "小谷城", kind: "prototype", note: "北近江への接続試作。史実街道とは主張しない。" },
  { from: "小谷城", to: "観音寺城", kind: "prototype", note: "湖東接続試作。史実街道とは主張しない。" },
  { from: "観音寺城", to: "坂本城", kind: "historical-corridor", note: "東山道・湖岸回廊。タイル経路未描画、琵琶湖横断にならないか地形生成後に検証。" },
];

export interface MinoOmiPlanIssues {
  duplicateTiles: string[];
  tooClosePairs: string[];
  edgeViolations: string[];
  disconnected: string[];
}

/** Structural checks CJ can re-run: unique tiles, >=6-tile spacing,
 *  >=12-tile border margin, and every candidate connected (via the
 *  road graph) to at least one existing anchor. Terrain land/water
 *  and road tile paths cannot be checked until generation. */
export function checkMinoOmiPlan(
  candidates: readonly MinoOmiCandidate[] = MINO_OMI_CANDIDATES,
  roads: readonly TokaiRoad[] = MINO_OMI_ROADS,
): MinoOmiPlanIssues {
  const ext = MINO_OMI_TERRAIN_EXTENSION;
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
  const reached = new Set<string>(MINO_OMI_ANCHORS.map((a) => a.name));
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
