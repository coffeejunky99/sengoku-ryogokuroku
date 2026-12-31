// Aki/Izumo/Hoki/Iwami next-region expansion candidates
// (AK map lead, 2026-12-31, MAP-130).
//
// Continuation of the nationwide playable expansion (user direct
// instruction 2026-12-29 via CJ, SENGOKU-EXPANSION-20261229) after
// Bitchu/Bingo/Inaba (MAP-127..129, terrain H). Planning data only:
// nothing in the runtime imports this yet, game rules / frozen v16 /
// formal values are unchanged, and adoption (faction, stats, kamon,
// colours) is CJ's call. Kamon are all null per the user instruction
// 2026-12-29 (historically evidenced only).
//
// Era yardstick is the same 1550s-1570s scenario assumption as the
// earlier expansion files. Excluded for spacing at this tile scale
// (the >=6-tile rule): Sakurao (~5.7 tiles from Sato-Kanayama; it
// was the Mori forward base for Itsukushima in 1555, so CJ may
// prefer it over Sato-Kanayama) and Niitakayama (~4.1 tiles from
// the Mihara anchor; Kobayakawa Takakage's seat from 1552, so CJ
// may prefer it over the borderline Mihara). Excluded as
// period-inappropriate: Hiroshima (1589, already noted in MAP-127).

import type { KinkiCandidate } from "./expansion-kinki";
import type { TokaiRoad } from "./expansion-tokai";

export type AkiCandidate = KinkiCandidate;

/**
 * Terrain extension needed west of terrain H (301x168,
 * lon 132.375-140.840625, lat 34.03620689655172-37.87413793103448;
 * 0.028125 deg lon / ~0.022845 deg lat per tile). Padding west 32
 * keeps every candidate >=12 tiles from the new western border
 * (Yamabuki lands at x=33) and leaves headroom toward Suo/Nagato,
 * matching the margin rule used for terrains B-H. Generation is the
 * next slot; land/water and road tile paths are unverified until
 * then.
 */
export const AKI_TERRAIN_EXTENSION = {
  baseColumns: 301,
  baseRows: 168,
  padWest: 32,
  columns: 333,
  rows: 168,
  lon0: 131.475,
  lon1: 140.840625,
  lat0: 34.03620689655172,
  lat1: 37.87413793103448,
  status: "spec-only-generation-next-slot",
} as const;

/** Existing anchors (terrain-H tiles shifted +32 west padding). */
export const AKI_ANCHORS = [
  { name: "三原城", tile: { x: 57, y: 152 } },
  { name: "神辺城", tile: { x: 67, y: 146 } },
  { name: "備中松山城", tile: { x: 76, y: 134 } },
  { name: "鳥取城", tile: { x: 98, y: 103 } },
] as const;

export const AKI_CANDIDATES: readonly AkiCandidate[] = [
  {
    castleId: "yoshida-koriyama-jo",
    name: "吉田郡山城",
    eraName: "吉田郡山城",
    lat: 34.674286,
    lon: 132.709589,
    tile: { x: 43, y: 140 },
    eraVerdict: "fits",
    eraHouse: "毛利氏",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E5%90%89%E7%94%B0%E9%83%A1%E5%B1%B1%E5%9F%8E",
    ],
    note: "安芸の毛利氏の居城。大永3年（1523）に元就が入城して郡山全体へ拡張し、天文9-10年（1540-41）の尼子軍の包囲を退けた。広島城移転まで毛利氏の本拠。座標はWikipedia座標欄。",
  },
  {
    castleId: "sato-kanayama-jo",
    name: "佐東銀山城",
    eraName: "銀山城（佐東）",
    lat: 34.456,
    lon: 132.4485194,
    tile: { x: 34, y: 149 },
    eraVerdict: "fits",
    eraHouse: "安芸武田氏（のち大内氏・毛利氏）",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E4%BD%90%E6%9D%B1%E9%8A%80%E5%B1%B1%E5%9F%8E",
    ],
    note: "安芸武田氏の本拠だった巨大な連郭式山城。天文10年（1541）に毛利・大内方に落とされ安芸武田氏は滅亡、天文23年（1554）の防芸引分で毛利支配下に入り関ヶ原まで続いた。座標はWikipedia座標欄。",
  },
  {
    castleId: "hinoyama-jo-aki",
    name: "日野山城",
    eraName: "日野山城（日山城）",
    lat: 34.735417,
    lon: 132.487361,
    tile: { x: 35, y: 137 },
    eraVerdict: "fits",
    eraHouse: "吉川氏（毛利氏配下）",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/日野山城"],
    note: "安芸山県郡の吉川氏の居城。天文19年（1550）に家督を継いだ吉川元春が再整備して本拠とし、元長・広家の3代で全山要塞化した。国の史跡「吉川氏城館跡」の一部。座標はWikipedia座標欄。",
  },
  {
    castleId: "gassantoda-jo",
    name: "月山富田城",
    eraName: "月山富田城",
    lat: 35.36095,
    lon: 133.1852611,
    tile: { x: 60, y: 110 },
    eraVerdict: "fits",
    eraHouse: "尼子氏",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E6%9C%88%E5%B1%B1%E5%AF%8C%E7%94%B0%E5%9F%8E",
    ],
    note: "出雲の尼子氏の本拠。経久・晴久の代に山陰・山陽八ヶ国守護の大大名の首城となり、永禄9年（1566）に毛利氏の包囲で開城し尼子氏は滅亡した。座標はWikipedia座標欄。",
  },
  {
    castleId: "ueshi-jo",
    name: "羽衣石城",
    eraName: "羽衣石城",
    lat: 35.4373111,
    lon: 133.8984583,
    tile: { x: 86, y: 106 },
    eraVerdict: "fits",
    eraHouse: "南条氏",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/羽衣石城"],
    note: "伯耆東部の南条氏の本拠で、山陰道と東郷池を臨む要衝。永禄から天正年間に伯耆支配を巡り尼子氏・毛利氏と攻防を繰り返した。座標はWikipedia座標欄。",
  },
  {
    castleId: "yamabuki-jo-iwami",
    name: "山吹城",
    eraName: "山吹城（石見）",
    lat: 35.104167,
    lon: 132.43075,
    tile: { x: 33, y: 121 },
    eraVerdict: "fits",
    eraHouse: "大内氏（のち毛利氏）",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E5%B1%B1%E5%90%B9%E5%9F%8E"],
    note: "石見銀山防衛のために大内氏が築いた山城で、銀山争奪戦の中心。永禄5年（1562）に毛利氏が銀山とともに掌握し、吉川元春の家臣を置いた。国の史跡「石見銀山遺跡」の一部。座標はWikipedia座標欄。",
  },
];

export const AKI_ROADS: readonly TokaiRoad[] = [
  { from: "三原城", to: "佐東銀山城", kind: "historical-corridor", note: "山陽道回廊。タイル経路未描画、地形生成後に検証。" },
  { from: "佐東銀山城", to: "吉田郡山城", kind: "prototype", note: "太田川沿いの接続試作。史実街道とは主張しない。" },
  { from: "吉田郡山城", to: "日野山城", kind: "prototype", note: "安芸山間部の接続試作。史実街道とは主張しない。" },
  { from: "日野山城", to: "山吹城", kind: "prototype", note: "安芸から石見への接続試作。史実街道とは主張しない。" },
  { from: "山吹城", to: "月山富田城", kind: "prototype", note: "石見から出雲への接続試作。史実街道とは主張しない。" },
  { from: "月山富田城", to: "羽衣石城", kind: "historical-corridor", note: "山陰道回廊。タイル経路未描画、地形生成後に検証。" },
  { from: "羽衣石城", to: "鳥取城", kind: "historical-corridor", note: "山陰道回廊。タイル経路未描画、地形生成後に検証。" },
];

export interface AkiPlanIssues {
  duplicateTiles: string[];
  tooClosePairs: string[];
  edgeViolations: string[];
  disconnected: string[];
}

/** Structural checks CJ can re-run: unique tiles, >=6-tile spacing,
 *  >=12-tile border margin, and every candidate connected (via the
 *  road graph) to at least one existing anchor. Terrain land/water
 *  and road tile paths cannot be checked until generation. */
export function checkAkiPlan(
  candidates: readonly AkiCandidate[] = AKI_CANDIDATES,
  roads: readonly TokaiRoad[] = AKI_ROADS,
): AkiPlanIssues {
  const ext = AKI_TERRAIN_EXTENSION;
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
  const reached = new Set<string>(AKI_ANCHORS.map((a) => a.name));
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
