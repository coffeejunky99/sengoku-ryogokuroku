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
