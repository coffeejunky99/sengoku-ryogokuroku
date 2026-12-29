// Placement/road resolution for the ready-with-notes stage-1 castles
// (AK map lead, 2026-12-27).
//
// CJ's 2026-12-27 14:15 note: the ready five are integrated (15 castles,
// 7 factions, stage1-expansion=2) and the next step is to verify the
// era/position caveats of the remaining 4-6 candidates and expand
// independently. Those are the six "ready-with-notes" castles from
// expansion-readiness.ts. This module resolves, per castle:
//   - placement: projected tile/terrain, and the land tile to actually
//     place on when the projection lands on a river (Edo, Takato), using
//     the same 1-tile water-avoidance the existing castles already use;
//   - map-edge distance (Tsuchiura sits 1 tile from the east border,
//     Aizu 4 from the north border: territory/roads truncate there);
//   - road corridors to the two nearest of the current 15 castles
//     (existing 10 + ready 5), to the nearest peer candidate, and the
//     spur to the nearest existing road tile (drawing effort only, as
//     in expansion-roads.ts; not march days or any game rule);
//   - updated kamon status: Ashina (丸に三引両) and Sano (三つ巴, swirl
//     direction unspecified in sources) were source-confirmed on
//     2026-12-27; Sugaya remains unconfirmed and is never guessed.
// It decides no faction, stat or game rule, adds no road tile, and
// nothing in the runtime imports it yet; frozen v16 is untouched.
import type { ExpansionCandidate } from "./expansion";
import type { CastleReadiness } from "./expansion-readiness";
import { describeLink, type RoadLinkCandidate, type TilePoint } from "./expansion-roads";
import type { TerrainCode, TileMapData } from "./tile-map";

export interface KamonUpdate {
  castleId: string;
  house: string;
  /** Confirmed kamon name, or null = still unconfirmed, never guessed. */
  kamon: string | null;
  /** Caveat for CJ (e.g. swirl direction unspecified), Japanese. */
  note: string;
  sourceUrl: string;
}

/** Kamon re-checks for the three houses left unconfirmed in MAP-86. */
export const KAMON_UPDATES_20261227: readonly KamonUpdate[] = [
  {
    castleId: "aizu-wakamatsu-jo",
    house: "蘆名氏",
    kamon: "丸に三引両",
    note: "会津藩主歴代家紋の研究では「九つ割三つ引」とも記される異称あり。データ上の三つ葉葵は会津松平期で使わない",
    sourceUrl: "http://ja.wikipedia.org/wiki/蘆名氏",
  },
  {
    castleId: "karasawayama-jo",
    house: "佐野氏",
    kamon: "三つ巴",
    note: "出典は向き（左/右）を特定しない。宇都宮=左三つ巴・結城=右三つ巴と紋だけでは区別できないため、旗色・旗形での区別が必須",
    sourceUrl: "http://ja.wikipedia.org/wiki/%E4%BD%90%E9%87%8E%E6%B0%8F",
  },
  {
    castleId: "tsuchiura-jo",
    house: "菅谷氏",
    kamon: null,
    note: "今回も出典を確認できず未確認のまま。土浦城の三つ石畳は江戸期土屋氏の紋で使わない",
    sourceUrl: "http://ja.wikipedia.org/wiki/土浦城",
  },
];

/**
 * Kamon checks for the houses CJ added in the private 23-castle stage 8
 * plus the two still-unconfirmed houses, 2026-12-28 (MAP-104).
 * Nihonmatsu-Hatakeyama and Hitachi-Edo were source-confirmed; Oda
 * (Sugaya's overlord, not itself a castle in the current set) is
 * 六州浜 per Tsukuba City's goshuin reporting. Sugaya and Oi remain
 * unconfirmed: descent claims (菅原氏 / 小笠原氏) suggest 梅鉢 / 三階菱
 * but no source states either house used it, so neither is guessed.
 */
export const KAMON_UPDATES_20261228: readonly KamonUpdate[] = [
  {
    castleId: "nihonmatsu-jo",
    house: "二本松畠山氏",
    kamon: "足利二つ引",
    note: "二本松氏・畠山氏とも足利二つ引。姓氏資料では一流に「丸に二つ引両・村濃」の異伝もあり、採用時は無地円なしの二つ引を正とするかCJ判断。データ上の丹羽氏は江戸期で使わない",
    sourceUrl: "http://ja.wikipedia.org/wiki/二本松氏",
  },
  {
    castleId: "mito-jo",
    house: "常陸江戸氏",
    kamon: "左三つ巴",
    note: "宇都宮氏も左三つ巴のため紋だけでは区別できない。旗色・旗形での区別が必須。データ上の三つ葉葵は水戸徳川期で使わない",
    sourceUrl: "https://ja.wikipedia.org/wiki/%E6%B1%9F%E6%88%B8%E6%B0%8F",
  },
  {
    castleId: "tsuchiura-jo",
    house: "菅谷氏",
    kamon: null,
    note: "再調査でも直接出典なし。菅原道真後裔を称するため梅鉢が推測されるが、菅谷氏の使用を示す出典がないため採用しない。主家・小田氏は六州浜（つくば市御城印報道）だが土浦城主の紋ではない",
    sourceUrl: "https://www.asahi.com/articles/ASR2X7WNBR28UJHB010.html",
  },
  {
    castleId: "komoro-jo",
    house: "大井氏",
    kamon: null,
    note: "再調査でも直接出典なし。本家小笠原氏は三階菱だが、大井氏の使用を示す出典がないため採用しない。武田期は武田菱・仙石期は無の字で代替可",
    sourceUrl: "http://ja.wikipedia.org/wiki/大井氏",
  },
];

/**
 * Kamon status as of 2026-12-29 (MAP-108/110/111). Sugaya's
 * 亀甲の内に桔梗 is confirmed in Tsuchiura City Museum material
 * (derived from 関東幕注文); CJ re-verified it 2026-12-29 12:15 and
 * integrated an original simplified drawing. Oi remains unconfirmed:
 * CJ noted a modern 松皮菱 example (御城印 etc.) but the house/period
 * direct source and variants are unverified, so it stays unadopted
 * under the user's historical-only rule.
 */
export const KAMON_UPDATES_20261229: readonly KamonUpdate[] = [
  {
    castleId: "tsuchiura-jo",
    house: "菅谷氏",
    kamon: "亀甲の内に桔梗",
    note: "土浦市立博物館『霞』番外第5号（2022-11-01）p1が関東幕注文を根拠に記載。異伝（亀甲に十二葉菊／亀甲に巴）の扱いはCJ判断。現代図版の転載はせず独自簡略図案のみ",
    sourceUrl: "https://www.city.tsuchiura.lg.jp/data/doc/1667201240_doc_44_0.pdf",
  },
  {
    castleId: "komoro-jo",
    house: "大井氏",
    kamon: null,
    note: "再確認でも未確認（MAP-110）。CJ 12/29 12:15：御城印等の現代資料に松皮菱の例があるが対象系統・年代の直接史料と異伝が未照合のため未採用。小笠原三階菱も採用しない",
    sourceUrl: "http://ja.wikipedia.org/wiki/大井氏",
  },
];

export interface NotesCastlePlan {
  castleId: string;
  name: string;
  eraName: string | null;
  eraLordHouse: string | null;
  /** Straight-projection tile and its terrain. */
  projectedTile: TilePoint;
  projectedTerrain: TerrainCode;
  /** Tile to place on: suggested land tile when projected on water/river. */
  placementTile: TilePoint;
  placementTerrain: TerrainCode;
  /** Placement offset from projection in tiles (0 = as projected). */
  placementOffsetTiles: number;
  edgeDistanceTiles: number;
  /** Kamon after the 2026-12-27 re-check; null = unconfirmed. */
  kamon: string | null;
  notes: readonly string[];
  /** Two nearest of the current 15 castles by land-path length. */
  toCurrent: RoadLinkCandidate[];
  /** Nearest other ready-with-notes candidate, if reachable. */
  toPeer: RoadLinkCandidate | null;
  /** Spur to the nearest existing road tile. */
  roadSpur: RoadLinkCandidate | null;
}

const key = (x: number, y: number) => `${String(x)},${String(y)}`;

/**
 * Plans for every "ready-with-notes" castle. `plan` supplies projected
 * tiles; current-15 tiles are the tile map's castles plus the ready five.
 */
export function notesCastlePlans(
  d: TileMapData,
  plan: readonly ExpansionCandidate[],
  readiness: readonly CastleReadiness[],
): NotesCastlePlan[] {
  const planById = new Map(plan.map((c) => [c.castleId, c]));
  const kamonById = new Map(KAMON_UPDATES_20261227.map((k) => [k.castleId, k]));

  const tileOf = (castleId: string): TilePoint | null => {
    const c = planById.get(castleId);
    if (!c) return null;
    return c.suggestedTile ? { x: c.suggestedTile.x, y: c.suggestedTile.y } : c.tile;
  };

  const current = [
    ...d.castles.map((c) => ({
      id: c.id,
      name: c.name,
      tile: c.tile ?? {
        x: Math.floor(c.position.x / d.tileSize),
        y: Math.floor(c.position.y / d.tileSize),
      },
    })),
    ...readiness
      .filter((r) => r.tier === "ready")
      .map((r) => {
        const tile = tileOf(r.verification.castleId);
        return tile
          ? { id: r.verification.castleId, name: r.verification.name, tile }
          : null;
      })
      .filter((v): v is { id: string; name: string; tile: TilePoint } => v !== null),
  ];

  const peers = readiness
    .filter((r) => r.tier === "ready-with-notes")
    .map((r) => {
      const tile = tileOf(r.verification.castleId);
      return tile
        ? { id: r.verification.castleId, name: r.verification.name, tile }
        : null;
    })
    .filter((v): v is { id: string; name: string; tile: TilePoint } => v !== null);

  const allCastleTiles = [...current, ...peers];

  return readiness
    .filter((r) => r.tier === "ready-with-notes")
    .map((r) => {
      const v = r.verification;
      const candidate = planById.get(v.castleId);
      const placementTile = tileOf(v.castleId) ?? { x: 0, y: 0 };
      const blockedFor = (targetTile: TilePoint) =>
        new Set(
          allCastleTiles
            .filter(
              (c) =>
                !(c.tile.x === placementTile.x && c.tile.y === placementTile.y) &&
                !(c.tile.x === targetTile.x && c.tile.y === targetTile.y),
            )
            .map((c) => key(c.tile.x, c.tile.y)),
        );
      const linksTo = (targets: typeof current) =>
        targets
          .map((t) => describeLink(d, placementTile, t.id, t.name, t.tile, blockedFor(t.tile)))
          .filter((x): x is RoadLinkCandidate => x !== null)
          .sort((a, b) => a.pathLengthTiles - b.pathLengthTiles);
      const nearestRoadTile = d.roadTiles
        .map(([x, y]) => ({ x, y }))
        .sort(
          (a, b) =>
            Math.hypot(a.x - placementTile.x, a.y - placementTile.y) -
            Math.hypot(b.x - placementTile.x, b.y - placementTile.y),
        )[0];
      const kamonUpdate = kamonById.get(v.castleId);
      return {
        castleId: v.castleId,
        name: v.name,
        eraName: v.eraName,
        eraLordHouse: v.eraLordHouse,
        projectedTile: candidate?.tile ?? placementTile,
        projectedTerrain: candidate?.terrain ?? "S",
        placementTile,
        placementTerrain: (d.terrainRows[placementTile.y]?.[placementTile.x] ??
          "S") as TerrainCode,
        placementOffsetTiles: candidate
          ? Math.hypot(
              placementTile.x - candidate.tile.x,
              placementTile.y - candidate.tile.y,
            )
          : 0,
        edgeDistanceTiles: candidate?.edgeDistanceTiles ?? 0,
        kamon: kamonUpdate ? kamonUpdate.kamon : v.eraKamon,
        notes: kamonUpdate ? [...v.notes, kamonUpdate.note] : v.notes,
        toCurrent: linksTo(current).slice(0, 2),
        toPeer: linksTo(peers.filter((t) => t.id !== v.castleId))[0] ?? null,
        roadSpur: nearestRoadTile
          ? describeLink(
              d,
              placementTile,
              "road-tile",
              "最寄り街道タイル",
              nearestRoadTile,
              blockedFor(nearestRoadTile),
            )
          : null,
      };
    });
}
