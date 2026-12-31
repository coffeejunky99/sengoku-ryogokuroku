// Suo/Nagato/western-Iwami next-region expansion candidates
// (AK map lead, 2027-01-01, MAP-133).
//
// Continuation of the nationwide playable expansion (user direct
// instruction 2026-12-29 via CJ, SENGOKU-EXPANSION-20261229) after
// Aki/Izumo/Hoki/Iwami (MAP-130..132, terrain I). Planning data
// only: nothing in the runtime imports this yet, game rules /
// frozen v16 / formal values are unchanged, and adoption
// (faction, stats, kamon, colours) is CJ's call. Kamon are all
// null per the user instruction 2026-12-29 (historically
// evidenced only).
//
// Era yardstick is the same 1550s-1570s scenario assumption as
// the earlier expansion files. Excluded as period-inappropriate:
// Iwakuni/Yokoyama (1601) and Hagi/Shizuki (1604), which leaves
// the Sato-Kanayama -> Wakayama Sanyodo leg long (~30 tiles
// straight); CJ may want an intermediate eastern-Suo node, but
// no era-fitting one was confirmed this slot. Excluded for
// spacing at this tile scale (the >=6-tile rule): Ouchi-shi
// Yakata (~0.6 tiles from Konomine; it is the Ouchi residence
// and Konomine its tsume-no-shiro, so CJ may prefer the yakata
// as the Yamaguchi node) and Migita-ga-take (~5.4 tiles from
// Konomine; the Hofu/Yamaguchi-defence castle surrendered to
// the Mori in 1555, so CJ may prefer it over Konomine).

import type { KinkiCandidate } from "./expansion-kinki";
import type { TokaiRoad } from "./expansion-tokai";

export type SuoCandidate = KinkiCandidate;

/**
 * Terrain extension needed west and south of terrain I (333x168,
 * lon 131.475-140.840625, lat 34.03620689655172-37.87413793103448;
 * 0.028125 deg lon / ~0.022845 deg lat per tile). Padding west
 * 32 and south 16 keeps every candidate >=12 tiles from the new
 * borders (Kushizaki lands at x=14, y=170; it sits below terrain
 * I's southern edge, hence the south padding, which also leaves
 * headroom toward northern Kyushu). Generation is the next slot;
 * land/water and road tile paths are unverified until then.
 */
export const SUO_TERRAIN_EXTENSION = {
  baseColumns: 333,
  baseRows: 168,
  padWest: 32,
  padSouth: 16,
  columns: 365,
  rows: 184,
  lon0: 130.575,
  lon1: 140.840625,
  lat0: 33.67068965517242,
  lat1: 37.87413793103448,
  status: "spec-only-generation-next-slot",
} as const;

/** Existing anchors (terrain-I tiles shifted +32 west padding). */
export const SUO_ANCHORS = [
  { name: "佐東銀山城", tile: { x: 66, y: 149 } },
  { name: "吉田郡山城", tile: { x: 75, y: 140 } },
  { name: "山吹城", tile: { x: 65, y: 121 } },
] as const;

export const SUO_CANDIDATES: readonly SuoCandidate[] = [
  {
    castleId: "nanao-jo-iwami",
    name: "七尾城",
    eraName: "七尾城（益田城）",
    lat: 34.671972,
    lon: 131.863778,
    tile: { x: 45, y: 140 },
    eraVerdict: "fits",
    eraHouse: "益田氏",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/七尾城_(石見国)"],
    note: "石見西部の益田氏の居城で、三宅御土居とともに国史跡「益田氏城館跡」。天文24年（1555）の厳島の戦いで同盟相手の陶晴賢を失った益田藤兼が毛利氏への備えに大改修し、のち毛利氏に属した。座標はWikipedia座標欄。",
  },
  {
    castleId: "tsuwano-jo",
    name: "津和野城",
    eraName: "津和野城（三本松城）",
    lat: 34.460043,
    lon: 131.763749,
    tile: { x: 42, y: 149 },
    eraVerdict: "fits",
    eraHouse: "吉見氏",
    kamon: null,
    sources: [
      "https://japanalmanac.com/castles/tsuwano-castle/",
      "https://www.pref.shimane.lg.jp/life/bunka/bunkazai/event/saninshisekigaidobook.data/guidebook01new.pdf",
    ],
    note: "石見西部の吉見氏の居城。永仁3年（1295）頃の築城と伝わり、戦国期は大内氏・陶氏方の益田氏と対立しつつ毛利氏と結んだ。関ヶ原後に坂崎氏が大改修する前の吉見氏時代の山城が対象。座標は日本城郭協会系の位置データKML由来の値。",
  },
  {
    castleId: "wakayama-jo-suo",
    name: "若山城",
    eraName: "富田若山城",
    lat: 34.0843389,
    lon: 131.7278,
    tile: { x: 40, y: 165 },
    eraVerdict: "fits",
    eraHouse: "陶氏",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E8%8B%A5%E5%B1%B1%E5%9F%8E",
      "https://en.wikipedia.org/wiki/Wakayama_Castle_(Su%C5%8D)",
    ],
    note: "周防都濃郡富田の陶氏の本城で、山陽道と瀬戸内海を望む要衝。天文20年（1551）に陶隆房（晴賢）がここで挙兵して大寧寺の変を起こし、弘治3年（1557）頃に毛利氏の防長経略で落城・廃城となった。座標は英語版Wikipedia座標欄。",
  },
  {
    castleId: "konomine-jo",
    name: "高嶺城",
    eraName: "高嶺城（鴻ノ峰城）",
    lat: 34.18425,
    lon: 131.4625,
    tile: { x: 31, y: 161 },
    eraVerdict: "fits",
    eraHouse: "大内氏（のち毛利氏）",
    kamon: null,
    sources: [
      "https://nihoner.com/japanese-history/places/konomine-castle/",
      "https://en.wikipedia.org/wiki/K%C5%8Dnomine_Castle",
    ],
    note: "山口の大内氏館の詰めの城。弘治2年（1556）に最後の当主・大内義長が毛利氏の侵攻に備えて築城を始めたが完成前に放棄し、大内氏滅亡後は毛利氏が完成させて城番を置いた。国史跡「大内氏遺跡」の一部。座標は出典ページの座標欄。",
  },
  {
    castleId: "kushizaki-jo",
    name: "櫛崎城",
    eraName: "櫛崎城（串崎城）",
    lat: 33.989306,
    lon: 130.99389,
    tile: { x: 14, y: 170 },
    eraVerdict: "fits",
    eraHouse: "内藤氏（大内氏重臣、のち毛利氏）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E6%AB%9B%E5%B4%8E%E5%9F%8E"],
    note: "長門豊浦郡長府の、関門海峡を望む要衝の平山城。戦国期に大内氏の重臣・内藤隆春が築城し、永禄12年（1569）に城番を置いた記録がある。九州への渡海口として次地域への接続点になる。座標はWikipedia座標欄。",
  },
];

export const SUO_ROADS: readonly TokaiRoad[] = [
  { from: "佐東銀山城", to: "若山城", kind: "historical-corridor", note: "山陽道回廊。直線約30タイルと長く、中間城の要否はCJ判断。タイル経路未描画、地形生成後に検証。" },
  { from: "若山城", to: "高嶺城", kind: "prototype", note: "周防から山口への接続試作。史実街道とは主張しない。" },
  { from: "高嶺城", to: "櫛崎城", kind: "prototype", note: "山口から長府への接続試作。史実街道とは主張しない。" },
  { from: "高嶺城", to: "津和野城", kind: "prototype", note: "山口から石見西部への接続試作。史実街道とは主張しない。" },
  { from: "津和野城", to: "七尾城", kind: "prototype", note: "石見西部の接続試作。史実街道とは主張しない。" },
  { from: "七尾城", to: "山吹城", kind: "historical-corridor", note: "山陰道回廊（石見海岸部）。タイル経路未描画、地形生成後に検証。" },
];

export interface SuoPlanIssues {
  duplicateTiles: string[];
  tooClosePairs: string[];
  edgeViolations: string[];
  disconnected: string[];
}

/** Structural checks CJ can re-run: unique tiles, >=6-tile spacing,
 *  >=12-tile border margin, and every candidate connected (via the
 *  road graph) to at least one existing anchor. Terrain land/water
 *  and road tile paths cannot be checked until generation. */
export function checkSuoPlan(
  candidates: readonly SuoCandidate[] = SUO_CANDIDATES,
  roads: readonly TokaiRoad[] = SUO_ROADS,
): SuoPlanIssues {
  const ext = SUO_TERRAIN_EXTENSION;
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
  const reached = new Set<string>(SUO_ANCHORS.map((a) => a.name));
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
