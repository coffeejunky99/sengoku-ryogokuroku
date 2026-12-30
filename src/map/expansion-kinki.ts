// Kinki (Ise/Yamato/Yamashiro/Kawachi) next-region expansion
// candidates (AK map lead, 2026-12-30, MAP-118).
//
// Continuation of the nationwide playable expansion (user direct
// instruction 2026-12-29 via CJ, SENGOKU-EXPANSION-20261229) after
// Tokai (MAP-112..114) and Mino/Omi (MAP-115..117, terrain D).
// Planning data only: nothing in the runtime imports this yet, game
// rules / frozen v16 / formal values are unchanged, and adoption
// (faction, stats, kamon, colours) is CJ's call. Kamon are all null
// per the user instruction 2026-12-29 (historically evidenced only).
//
// Era yardstick is the same 1550s-1570s scenario assumption as
// expansion-tokai.ts / expansion-mino-omi.ts. Excluded as
// period-inappropriate: Azuchi (1576), Osaka (1583), Fushimi
// (1592), Matsusaka (1588), Iga-Ueno (1585), Wakayama (1585) and
// the Tokugawa Nijo castle (1601). The old Nijo castle (1569,
// Ashikaga Yoshiaki's residence built by Oda Nobunaga; Kyoto City
// official stone-marker page) is also excluded here, not for era
// but for spacing: its site (Heian Jogakuin, approx. 35.0193,
// 135.7581) projects only ~4 tiles from the Sakamoto anchor and
// ~5 tiles from Shoryuji at this scale, below the >=6 spacing rule;
// CJ may still adopt it as a Kyoto node instead of Shoryuji.
// Shigisan castle is excluded for spacing too (~5 tiles from both
// Iimori and Takaya); its lord Matsunaga Hisahide is represented by
// Tamonyama. Tsutsui castle is ~3 tiles from Tamonyama.

import type { EraVerdict, TokaiRoad } from "./expansion-tokai";

export interface KinkiCandidate {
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
   *  (user instruction 2026-12-29). */
  kamon: null;
  sources: string[];
  note: string;
}

/**
 * Terrain extension needed west and south of terrain D (189x152,
 * lon 135.525-140.840625, lat 34.40172413793103-37.87413793103448;
 * 0.028125 deg lon / ~0.022845 deg lat per tile). Padding west 16
 * and south 16 keeps every candidate >=12 tiles from the new
 * borders, matching the margin rule used for terrains B/C/D.
 * Generated 2026-12-30 (MAP-119) as data/tile-map-e.v1.json with
 * terrain D embedded unchanged at offset (16, 0); see terrain-e.ts.
 * Five candidates land on land; Shoryuji's projection tile is
 * river, with nearest-land suggestion (21,129) forest for CJ.
 */
export const KINKI_TERRAIN_EXTENSION = {
  baseColumns: 189,
  baseRows: 152,
  padWest: 16,
  padSouth: 16,
  columns: 205,
  rows: 168,
  lon0: 135.075,
  lon1: 140.840625,
  lat0: 34.03620689655172,
  lat1: 37.87413793103448,
  status: "generated-map119-tile-map-e",
} as const;

/** Existing anchors (terrain-D tiles shifted +16 west padding). */
export const KINKI_ANCHORS = [
  { name: "坂本城", tile: { x: 28, y: 123 } },
  { name: "観音寺城", tile: { x: 38, y: 119 } },
  { name: "大垣城", tile: { x: 54, y: 109 } },
] as const;

export const KINKI_CANDIDATES: readonly KinkiCandidate[] = [
  {
    castleId: "kanbe-jo-ise",
    name: "神戸城",
    eraName: "神戸城（伊勢）",
    lat: 34.8790972,
    lon: 136.577425,
    tile: { x: 53, y: 131 },
    eraVerdict: "fits",
    eraHouse: "神戸氏",
    kamon: null,
    sources: ["http://ja.wikipedia.org/wiki/神戸城"],
    note: "天文年間（1532-1555）神戸具盛が築城し本拠を移した。北伊勢の神戸氏の居城で、1568年織田信長の北伊勢侵攻で和睦し信孝が養嗣子に入った。座標はWikipedia座標欄。",
  },
  {
    castleId: "okawachi-jo",
    name: "大河内城",
    eraName: "大河内城",
    lat: 34.527167,
    lon: 136.47278,
    tile: { x: 49, y: 146 },
    eraVerdict: "fits",
    eraHouse: "北畠氏",
    kamon: null,
    sources: [
      "http://ja.wikipedia.org/wiki/大河内城",
      "https://geoshape.ex.nii.ac.jp/nrct-poi/resource/24/240000198300.html",
    ],
    note: "応永22年（1415）北畠満雅築城。永禄12年（1569）北畠具教が織田信長の伊勢侵攻に対して籠城し、信雄への家督譲渡条件で和睦した南伊勢の要衝。三重県指定史跡。座標はWikipedia座標欄（歴史地名大系データセットも近接）。",
  },
  {
    castleId: "shoryuji-jo",
    name: "勝龍寺城",
    eraName: "勝龍寺城",
    lat: 34.9181139,
    lon: 135.7006917,
    tile: { x: 22, y: 129 },
    eraVerdict: "fits",
    eraHouse: "岩成氏（三好氏配下）→細川藤孝（織田氏配下）",
    kamon: null,
    sources: [
      "https://www.city.nagaokakyo.lg.jp/cmsfiles/contents/0000010/10788/dorui.pdf",
      "https://en.wikipedia.org/wiki/Sh%C5%8Dry%C5%ABji_Castle",
    ],
    note: "西国街道・久我畷に接する京都南西の要衝（長岡京市公式）。戦国期は三好家臣岩成友通が占拠し、永禄11年（1568）織田信長に降って細川藤孝が入り、元亀2年（1571）に大規模改修。座標はWikipedia座標欄。",
  },
  {
    castleId: "tamonyama-jo",
    name: "多聞山城",
    eraName: "多聞山城",
    lat: 34.6944389,
    lon: 135.83144194,
    tile: { x: 26, y: 139 },
    eraVerdict: "fits",
    eraHouse: "松永氏",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E5%A4%9A%E8%81%9E%E5%B1%B1%E5%9F%8E",
      "https://geoshape.ex.nii.ac.jp/nrct-poi/resource/30/300000272000.html",
    ],
    note: "永禄2年（1559）松永久秀が築城し大和支配の拠点とした。東大寺・興福寺を見下ろす奈良北の要地。天正4年（1576）破却。座標はWikipedia座標欄（歴史地名大系データセットも近接）。",
  },
  {
    castleId: "iimori-jo",
    name: "飯盛城",
    eraName: "飯盛城（飯盛山城）",
    lat: 34.7264083,
    lon: 135.653667,
    tile: { x: 20, y: 137 },
    eraVerdict: "fits",
    eraHouse: "三好氏",
    kamon: null,
    sources: [
      "https://www.city.shijonawate.lg.jp/uploaded/attachment/15212.pdf",
      "https://www.pref.osaka.lg.jp/o070080/toshimiryoku/osakathemuseum/miyoshinagayoshi.html",
      "http://ja.wikipedia.org/wiki/飯盛山城",
    ],
    note: "享禄3年（1530）木沢長政の居城として文献初出。永禄3年（1560）三好長慶が居城とし、京都・五畿内支配の拠点となった（四條畷市・大東市公式、国史跡）。座標はWikipedia座標欄。",
  },
  {
    castleId: "takaya-jo",
    name: "高屋城",
    eraName: "高屋城",
    lat: 34.54889,
    lon: 135.60961694,
    tile: { x: 19, y: 145 },
    eraVerdict: "fits",
    eraHouse: "畠山氏",
    kamon: null,
    sources: ["https://ja.wikipedia.org/wiki/%E9%AB%98%E5%B1%8B%E5%9F%8E"],
    note: "河内守護畠山氏の本拠。城主交替が頻繁で、永禄3年（1560）畠山高政が三好長慶に追放され、天正3年（1575）織田信長の攻撃で落城・廃城。築城年は諸説（羽曳野市教育委員会は文明11年頃推定）。座標はWikipedia座標欄。",
  },
];

export const KINKI_ROADS: readonly TokaiRoad[] = [
  { from: "観音寺城", to: "神戸城", kind: "prototype", note: "鈴鹿峠方向の接続試作。史実街道とは主張しない。" },
  { from: "神戸城", to: "大河内城", kind: "historical-corridor", note: "伊勢街道・参宮街道回廊。タイル経路未描画、地形生成後に検証。" },
  { from: "坂本城", to: "勝龍寺城", kind: "prototype", note: "京都南西への接続試作。史実街道とは主張しない。" },
  { from: "勝龍寺城", to: "飯盛城", kind: "prototype", note: "淀川・河内方向の接続試作。史実街道とは主張しない。" },
  { from: "飯盛城", to: "多聞山城", kind: "prototype", note: "生駒山地越えの接続試作。史実街道とは主張しない。" },
  { from: "飯盛城", to: "高屋城", kind: "prototype", note: "河内南北の接続試作。史実街道とは主張しない。" },
  { from: "多聞山城", to: "大河内城", kind: "prototype", note: "伊賀・伊勢方向の接続試作。史実街道とは主張しない。" },
];

export interface KinkiPlanIssues {
  duplicateTiles: string[];
  tooClosePairs: string[];
  edgeViolations: string[];
  disconnected: string[];
}

/** Structural checks CJ can re-run: unique tiles, >=6-tile spacing,
 *  >=12-tile border margin, and every candidate connected (via the
 *  road graph) to at least one existing anchor. Terrain land/water
 *  and road tile paths cannot be checked until generation. */
export function checkKinkiPlan(
  candidates: readonly KinkiCandidate[] = KINKI_CANDIDATES,
  roads: readonly TokaiRoad[] = KINKI_ROADS,
): KinkiPlanIssues {
  const ext = KINKI_TERRAIN_EXTENSION;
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
  const reached = new Set<string>(KINKI_ANCHORS.map((a) => a.name));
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
