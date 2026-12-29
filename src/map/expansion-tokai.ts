// Tokai next-region expansion candidates (AK map lead, 2026-12-29, MAP-112).
//
// CJ 13:45 slot (user direct instruction "急いでAKと進めて", case
// SENGOKU-EXPANSION-20261229): CJ added Oda/Kasama (Stage 9, 25 castles);
// AK prepares the non-overlapping next region: 5-10 castle candidates,
// roads and terrain data, with positions/sources, uncertain values kept
// distinct, and no kamon guessing. Planning data only: nothing in the
// runtime imports this yet, game rules / frozen v16 / formal values are
// unchanged, and adoption (faction, stats, kamon, colours) is CJ's call.
//
// Region chosen: the Tokaido corridor west of the current terrain-B map
// (Suruga -> Totomi -> Mikawa -> Owari/Mino), because it connects the
// existing Kanto/Kai map toward the capital and reuses the same tile
// scale. Era yardstick is the same 1550s-1570s scenario assumption as
// data/stage1-era-verification.md: Takashima (built 1592) and Kofu
// (1591+) are therefore excluded, and Sunpu is flagged needs-judgment
// (the early-modern castle is 1585; the Sengoku-period centre was the
// Imagawa residence, whose exact site is not established).

export type EraVerdict = "fits" | "needs-judgment" | "borderline";

export interface TokaiCandidate {
  castleId: string;
  name: string;
  /** Name/centre appropriate to the 1550s-1570s, if different. */
  eraName: string;
  lat: number;
  lon: number;
  /** Tile in the extended grid below (straight projection, unverified
   *  against generated terrain: land/water check is pending generation). */
  tile: { x: number; y: number };
  eraVerdict: EraVerdict;
  /** House holding it in the scenario era (source-backed, see sources). */
  eraHouse: string;
  /** Always null here: kamon must be historically evidenced before use
   *  (user instruction 2026-12-29); dataset kamon values for these
   *  castles belong to later houses and are NOT carried over. */
  kamon: null;
  sources: string[];
  note: string;
}

/**
 * Terrain extension needed to hold the candidates at the current tile
 * scale: terrain B is 117x128 (lon 137.55-140.840625, lat 34.95-
 * 37.87413793103448; 0.028125 deg lon / ~0.022845 deg lat per tile).
 * Padding west 40 and south 24 tiles keeps every candidate >=12 tiles
 * from the new border, matching the margin rule used for terrain B.
 * Generated 2026-12-29 (MAP-113) as data/tile-map-c.v1.json with
 * the same GSI DEM + water pipeline/manifests as terrain B; see
 * terrain-c.ts. All six candidates land on land tiles.
 */
export const TOKAI_TERRAIN_EXTENSION = {
  baseColumns: 117,
  baseRows: 128,
  padWest: 40,
  padSouth: 24,
  columns: 157,
  rows: 152,
  lon0: 136.425,
  lon1: 140.840625,
  lat0: 34.40172413793103,
  lat1: 37.87413793103448,
  status: "generated-map113-tile-map-c",
} as const;

/** Existing-map anchors the new region must connect to (extended-grid
 *  tiles, straight projection of their reference lat/lon). */
export const TOKAI_ANCHORS = [
  { name: "躑躅ヶ崎館", tile: { x: 76, y: 95 } },
  { name: "小田原城", tile: { x: 97, y: 114 } },
  { name: "高遠城", tile: { x: 58, y: 89 } },
] as const;

export const TOKAI_CANDIDATES: readonly TokaiCandidate[] = [
  {
    castleId: "sunpu-jo",
    name: "駿府城",
    eraName: "今川館（駿府）",
    lat: 34.9777,
    lon: 138.3853,
    tile: { x: 69, y: 126 },
    eraVerdict: "needs-judgment",
    eraHouse: "今川氏",
    kamon: null,
    sources: [
      "https://ja.wikipedia.org/wiki/%E9%9D%99%E5%B2%A1%E5%9F%8E",
      "src/map/data/stage1-era-verification.md",
    ],
    note: "近世駿府城は1585年築城開始。戦国期の中心は今川館だが正確な位置は不明（1568年焼失）。地点を今川館として置くかCJ判断。",
  },
  {
    castleId: "kakegawa-jo",
    name: "掛川城",
    eraName: "掛川城",
    lat: 34.7754,
    lon: 138.0147,
    tile: { x: 56, y: 135 },
    eraVerdict: "fits",
    eraHouse: "今川氏（朝比奈氏城代）",
    kamon: null,
    sources: [
      "https://www.city.kakegawa.shizuoka.jp/fs/8/4/5/8/1/_/iishitokakegawa.pdf",
      "https://ja.wikipedia.org/wiki/%E6%8E%9B%E5%B7%9D%E5%9F%8E",
    ],
    note: "文明年間に今川義忠の命で朝比奈泰煕が築城と伝わる。1568年徳川包囲・和議開城。東海道を扼する遠江東部の拠点。",
  },
  {
    castleId: "hamamatsu-jo",
    name: "浜松城",
    eraName: "引間城→浜松城",
    lat: 34.7117,
    lon: 137.7242,
    tile: { x: 46, y: 138 },
    eraVerdict: "borderline",
    eraHouse: "今川氏→徳川氏（1570年〜）",
    kamon: null,
    sources: [
      "https://www.city.hamamatsu.shizuoka.jp/kouen/siro/hamamatujou.html",
      "https://www.city.hamamatsu.shizuoka.jp/documents/139498/p4hamamatsucastle.pdf",
    ],
    note: "前身は今川勢力下の引間城。徳川家康が1570年に入城・拡張し浜松城と改称（浜松市公式）。シナリオ開始年次第で名称・勢力が変わる。",
  },
  {
    castleId: "okazaki-jo",
    name: "岡崎城",
    eraName: "岡崎城",
    lat: 34.9563,
    lon: 137.1588,
    tile: { x: 26, y: 127 },
    eraVerdict: "fits",
    eraHouse: "松平氏",
    kamon: null,
    sources: [
      "https://www.city.okazaki.lg.jp/_res/projects/default_project/_page_/001/008/195/keikankeikaku_1.pdf",
      "https://ja.wikipedia.org/wiki/%E5%B2%A1%E5%B4%8E%E5%9F%8E",
    ],
    note: "1452年西郷稠頼築城、1524年松平清康入城し三河統一の拠点（岡崎市資料）。家康生誕地。矢作川・乙川に接する。",
  },
  {
    castleId: "inuyama-jo",
    name: "犬山城",
    eraName: "犬山城",
    lat: 35.3883,
    lon: 136.9393,
    tile: { x: 18, y: 108 },
    eraVerdict: "fits",
    eraHouse: "織田氏",
    kamon: null,
    sources: [
      "https://www.city.inuyama.aichi.jp/_res/projects/default_project/_page_/001/007/541/02.pdf",
    ],
    note: "築城は定説なし。天文6年（1537）に織田信康が木之下城から移したといわれる（犬山市資料）。1565年信長攻略。木曽川沿い。",
  },
  {
    castleId: "gifu-jo",
    name: "岐阜城",
    eraName: "稲葉山城→岐阜城",
    lat: 35.4341,
    lon: 136.7822,
    tile: { x: 12, y: 106 },
    eraVerdict: "fits",
    eraHouse: "斎藤氏→織田氏（1567年〜）",
    kamon: null,
    sources: [
      "https://www.city.gifu.lg.jp/kankoubunka/bunkazai/1005557/1005558.html",
    ],
    note: "金華山（稲葉山）の山城。斎藤氏の居城、1567年織田信長が奪取し岐阜と改名・天下統一の拠点（岐阜市公式）。西端から12タイル。",
  },
];

export interface TokaiRoad {
  from: string;
  to: string;
  /** historical-corridor: follows a documented route corridor (Tokaido
   *  etc.) but the tile path is not yet drawn/verified.
   *  prototype: gameplay connection only, not a claimed historical road. */
  kind: "historical-corridor" | "prototype";
  note: string;
}

export const TOKAI_ROADS: readonly TokaiRoad[] = [
  { from: "小田原城", to: "駿府城", kind: "historical-corridor", note: "東海道（箱根越え）。タイル経路未描画、海岸・山地横断の検証は地形生成後。" },
  { from: "駿府城", to: "掛川城", kind: "historical-corridor", note: "東海道。タイル経路未描画。" },
  { from: "掛川城", to: "浜松城", kind: "historical-corridor", note: "東海道。タイル経路未描画。" },
  { from: "浜松城", to: "岡崎城", kind: "historical-corridor", note: "東海道（浜名湖・豊川を渡る）。タイル経路未描画。" },
  { from: "岡崎城", to: "犬山城", kind: "prototype", note: "尾張への接続。清洲等の候補を置かない間の試作接続で、史実街道とは主張しない。" },
  { from: "犬山城", to: "岐阜城", kind: "prototype", note: "木曽川沿いの接続試作。史実街道とは主張しない。" },
  { from: "躑躅ヶ崎館", to: "駿府城", kind: "prototype", note: "甲斐-駿河接続試作（富士川沿い想定）。史実街道とは主張しない。" },
  { from: "高遠城", to: "浜松城", kind: "prototype", note: "信濃-遠江接続試作（天竜川沿い想定）。史実街道とは主張しない。" },
];

export interface TokaiPlanIssues {
  duplicateTiles: string[];
  tooClosePairs: string[];
  edgeViolations: string[];
  disconnected: string[];
}

/** Structural checks CJ can re-run: unique tiles, >=6-tile spacing,
 *  >=12-tile border margin, and every candidate connected (via the road
 *  graph) to at least one existing-map anchor. Terrain land/water and
 *  road tile paths cannot be checked until the extension is generated. */
export function checkTokaiPlan(
  candidates: readonly TokaiCandidate[] = TOKAI_CANDIDATES,
  roads: readonly TokaiRoad[] = TOKAI_ROADS,
): TokaiPlanIssues {
  const ext = TOKAI_TERRAIN_EXTENSION;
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
  const reached = new Set<string>(TOKAI_ANCHORS.map((a) => a.name));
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
