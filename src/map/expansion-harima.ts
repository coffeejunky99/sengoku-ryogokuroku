// Settsu/Harima/Tamba/Izumi next-region expansion candidates
// (AK map lead, 2026-12-30, MAP-121).
//
// Continuation of the nationwide playable expansion (user direct
// instruction 2026-12-29 via CJ, SENGOKU-EXPANSION-20261229) after
// Tokai (MAP-112..114), Mino/Omi (MAP-115..117) and Kinki
// (MAP-118..120, terrain E). Planning data only: nothing in the
// runtime imports this yet, game rules / frozen v16 / formal values
// are unchanged, and adoption (faction, stats, kamon, colours) is
// CJ's call. Kamon are all null per the user instruction 2026-12-29
// (historically evidenced only).
//
// Era yardstick is the same 1550s-1570s scenario assumption as the
// earlier expansion files. Hanakuma is borderline: its construction
// is variously dated 1567/1568/1574, so a scenario starting in the
// 1550s would not have it. Excluded for spacing at this tile scale
// (the >=6-tile rule): Tatsuno (~5.1 tiles from Himeji; the
// Tatsuno Akamatsu are the western-Harima house CJ may prefer over
// Himeji), Gochaku and Okishio (both a few tiles from Himeji),
// Akutagawayama (a few tiles from Shoryuji) and Amagasaki (a few
// tiles south of Itami). Excluded as period-inappropriate: Akashi
// (1619), Sasayama (1609) and Ako (1648).

import type { KinkiCandidate } from "./expansion-kinki";
import type { TokaiRoad } from "./expansion-tokai";

export type HarimaCandidate = KinkiCandidate;

/**
 * Terrain extension needed west of terrain E (205x168,
 * lon 135.075-140.840625, lat 34.03620689655172-37.87413793103448;
 * 0.028125 deg lon / ~0.022845 deg lat per tile). Padding west 32
 * keeps every candidate >=12 tiles from the new western border
 * (Himeji lands at x=18) and leaves headroom toward Bizen,
 * matching the margin rule used for terrains B/C/D/E. Generation
 * is the next slot; land/water and road tile paths are unverified
 * until then.
 */
export const HARIMA_TERRAIN_EXTENSION = {
  baseColumns: 205,
  baseRows: 168,
  padWest: 32,
  columns: 237,
  rows: 168,
  lon0: 134.175,
  lon1: 140.840625,
  lat0: 34.03620689655172,
  lat1: 37.87413793103448,
  status: "generated-map122-tile-map-f",
} as const;

/** Existing anchors (terrain-E tiles shifted +32 west padding;
 *  Shoryuji uses the MAP-119 suggested land tile, not the river
 *  projection). */
export const HARIMA_ANCHORS = [
  { name: "勝龍寺城", tile: { x: 53, y: 129 } },
  { name: "飯盛城", tile: { x: 52, y: 137 } },
  { name: "高屋城", tile: { x: 51, y: 145 } },
] as const;

export const HARIMA_CANDIDATES: readonly HarimaCandidate[] = [
  {
    castleId: "itami-jo",
    name: "伊丹城",
    eraName: "伊丹城（のち有岡城）",
    lat: 34.7812944,
    lon: 135.4208917,
    tile: { x: 44, y: 135 },
    eraVerdict: "fits",
    eraHouse: "伊丹氏",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E4%BC%8A%E4%B8%B9%E5%9F%8E"],
    note: "南北朝時代に摂津国人伊丹氏が築城し、文明4年（1472）に改築。天文18年（1549）には三好長慶の半年以上の囲城に耐えた。天正2年（1574）荒木村重が落として大改修し有岡城に改称したため、シナリオ年次では伊丹城・伊丹氏が正しい。国の史跡。座標はWikipedia座標欄。",
  },
  {
    castleId: "hanakuma-jo",
    name: "花隈城",
    eraName: "花隈城",
    lat: 34.68805861,
    lon: 135.18287556,
    tile: { x: 35, y: 139 },
    eraVerdict: "borderline",
    eraHouse: "和田氏／荒木氏（織田氏配下、築城年・築城主は諸説）",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/花隈城"],
    note: "兵庫湊に面する摂津西端の要衝。築城は永禄10年（1567）荒木村重説・永禄11年（1568）和田惟政説・天正2年（1574）荒木村重説と諸説あり、1550年代開始のシナリオでは存在しないためborderline。天正8年（1580）池田恒興に攻められ落城・廃城。座標はWikipedia座標欄。",
  },
  {
    castleId: "miki-jo",
    name: "三木城",
    eraName: "三木城",
    lat: 34.79987139,
    lon: 134.98786306,
    tile: { x: 28, y: 134 },
    eraVerdict: "fits",
    eraHouse: "別所氏",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/三木城"],
    note: "明応元年（1492）前後に別所則治が築城したとされる東播磨の要衝で、御着城・英賀城と並ぶ播磨三大城。別所氏は赤松氏家臣から実力者となり、天正6年（1578）からの三木合戦で羽柴秀吉に兵糧攻めされた。国の史跡。座標はWikipedia座標欄。",
  },
  {
    castleId: "himeji-jo",
    name: "姫路城",
    eraName: "姫路城（小寺氏端城）",
    lat: 34.8393778,
    lon: 134.6940972,
    tile: { x: 18, y: 132 },
    eraVerdict: "fits",
    eraHouse: "小寺氏（城代は黒田氏）",
    kamon: null,
    sources: [
      "https://www.westjr.co.jp/company/info/issue/bsignal/08_vol_117/feature01.html",
      "https://www.city.himeji.lg.jp/castle/index.html",
    ],
    note: "史料で存在が明らかになるのは永禄4年（1561）の姫路正明寺文書で、当時は御着を本拠とする小寺氏の端城を重臣黒田重隆・職隆父子が預かっていたとされる。現在の大規模城郭は池田輝政の1601年以降の改築で、戦国期は小規模な山城だったと推察される。座標は既存108城データと同一。",
  },
  {
    castleId: "yakami-jo",
    name: "八上城",
    eraName: "八上城",
    lat: 35.0617806,
    lon: 135.2557167,
    tile: { x: 38, y: 123 },
    eraVerdict: "fits",
    eraHouse: "波多野氏",
    kamon: null,
    sources: [
      "https://www.city.tambasasayama.lg.jp/material/files/group/164/04_gaiyou.pdf",
      "http://ja.wikipedia.org/wiki/八上城",
    ],
    note: "山陰道を見下ろす高城山の山城で、文献上大永6年（1526）には築城されていた。波多野氏は丹波多紀郡を実効支配し、永禄年間に三好長慶・松永久秀と対立して一時奪われ永禄9年（1566）に奪還した。国の史跡（丹波篠山市公式）。座標はWikipedia座標欄。",
  },
  {
    castleId: "kuroi-jo",
    name: "黒井城",
    eraName: "黒井城",
    lat: 35.179167,
    lon: 135.104056,
    tile: { x: 33, y: 117 },
    eraVerdict: "fits",
    eraHouse: "荻野氏→赤井氏",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/黒井城"],
    note: "建武年間に赤松貞範が築城したとされる丹波氷上郡の山城。天文年間は荻野秋清が城主で、その後赤井直正が奪って拠点とし、永禄7年（1564）以降但馬・丹後へ勢力を広げた。天正7年（1579）明智光秀に落とされた。国の史跡。座標はWikipedia座標欄。",
  },
  {
    castleId: "kishiwada-jo",
    name: "岸和田城",
    eraName: "岸和田城",
    lat: 34.4588167,
    lon: 135.3707806,
    tile: { x: 42, y: 149 },
    eraVerdict: "fits",
    eraHouse: "松浦氏／三好氏",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E5%B2%B8%E5%92%8C%E7%94%B0%E5%9F%8E"],
    note: "和泉の中心城郭で、城の存在を示す最初の一次史料は永禄元年（1558）に三好氏が入城した記録。永禄3年（1560）三好実休が大規模改修し、阿波・讃岐・淡路から摂津・京への交通の要となった。大阪府史跡。座標はWikipedia座標欄。",
  },
];

export const HARIMA_ROADS: readonly TokaiRoad[] = [
  { from: "勝龍寺城", to: "伊丹城", kind: "historical-corridor", note: "西国街道回廊。タイル経路未描画、地形生成後に検証。" },
  { from: "飯盛城", to: "伊丹城", kind: "prototype", note: "摂津南北の接続試作。史実街道とは主張しない。" },
  { from: "伊丹城", to: "花隈城", kind: "historical-corridor", note: "西国街道・山陽道回廊。タイル経路未描画、地形生成後に検証。" },
  { from: "花隈城", to: "三木城", kind: "prototype", note: "東播磨内陸への接続試作。史実街道とは主張しない。" },
  { from: "三木城", to: "姫路城", kind: "prototype", note: "播磨東西の接続試作。史実街道とは主張しない。" },
  { from: "伊丹城", to: "八上城", kind: "prototype", note: "摂津から丹波への接続試作。史実街道とは主張しない。" },
  { from: "八上城", to: "黒井城", kind: "historical-corridor", note: "山陰道回廊。タイル経路未描画、地形生成後に検証。" },
  { from: "黒井城", to: "姫路城", kind: "prototype", note: "丹波から播磨への接続試作。史実街道とは主張しない。" },
  { from: "高屋城", to: "岸和田城", kind: "prototype", note: "河内から和泉への接続試作。史実街道とは主張しない。" },
];

export interface HarimaPlanIssues {
  duplicateTiles: string[];
  tooClosePairs: string[];
  edgeViolations: string[];
  disconnected: string[];
}

/** Structural checks CJ can re-run: unique tiles, >=6-tile spacing,
 *  >=12-tile border margin, and every candidate connected (via the
 *  road graph) to at least one existing anchor. Terrain land/water
 *  and road tile paths cannot be checked until generation. */
export function checkHarimaPlan(
  candidates: readonly HarimaCandidate[] = HARIMA_CANDIDATES,
  roads: readonly TokaiRoad[] = HARIMA_ROADS,
): HarimaPlanIssues {
  const ext = HARIMA_TERRAIN_EXTENSION;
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
  const reached = new Set<string>(HARIMA_ANCHORS.map((a) => a.name));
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
