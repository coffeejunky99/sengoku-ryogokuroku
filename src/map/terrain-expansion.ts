// Wide-area terrain expansion connection check (AK map lead, 2026-12-27).
//
// CJ's 2026-12-27 16:15 note integrated Karasawayama/Iwatsuki (19 castles,
// stage1-expansion=4) and left Aizu-Kurokawa and Tsuchiura waiting for a
// wider terrain area: on the current 96x116 grid they sit 4 and 1 tiles
// from the border, so territory tint and roads truncate there (MAP-89).
// This module verifies that the grid can grow north/east WITHOUT moving
// anything that already exists:
//   - tile scale and projection degrees-per-tile stay identical, padding
//     is whole tiles, so every existing terrain tile, castle tile, road
//     tile and route-segment endpoint maps 1:1 by a constant offset
//     (padWest, padNorth) and the old terrainRows embed verbatim;
//   - padding is sized so Aizu/Tsuchiura (and every placed castle) keep
//     at least `marginTiles` to the nearest border;
//   - the new lon/lat bounds, the count of not-yet-generated tiles, and
//     the GSI elevation-tile (DEM10B PNG, z=10, same source as v3) fetch
//     count for regenerating the padded area are reported, so CJ can
//     judge cost (¥0: public tiles, attribution only) before adoption;
//   - reference castles (castles-japan.json) that newly fall inside the
//     expanded bounds are listed as intermediate candidates only.
// Planning/verification only: no terrain is generated here, nothing in
// the runtime imports it yet, no faction/stat/rule decision, frozen v16
// untouched.
import type { CastleInfo } from "./castles";
import type { MapProjection } from "./expansion";
import type { TileMapData } from "./tile-map";

export interface ExpansionTarget {
  name: string;
  /** Tile on the current grid (straight projection / MAP-89 placement). */
  tile: { x: number; y: number };
}

export interface TerrainExpansionPlan {
  marginTiles: number;
  padWest: number;
  padNorth: number;
  padEast: number;
  padSouth: number;
  columns: number;
  rows: number;
  /** New projection bounds; degrees-per-tile identical to current. */
  projection: MapProjection;
  /** Tiles whose terrain still has to be generated (padded area). */
  unknownTileCount: number;
  /** GSI z=10 elevation tiles covering old / new bounds (fetch estimate). */
  gsiTilesBefore: number;
  gsiTilesAfter: number;
  /** Targets with their tile and border distance on the expanded grid. */
  targets: readonly {
    name: string;
    tile: { x: number; y: number };
    edgeDistanceTiles: number;
  }[];
  /** Reference castles newly inside bounds (not in current bounds). */
  newlyInBounds: readonly { id: string; name: string; tile: { x: number; y: number } }[];
  notes: readonly string[];
}

/** Slippy-map tile range count for a lon/lat box at zoom z. */
export function slippyTileCount(p: MapProjection, z: number): number {
  const n = 2 ** z;
  const x = (lon: number) => Math.floor(((lon + 180) / 360) * n);
  const y = (lat: number) => {
    const r = (lat * Math.PI) / 180;
    return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
  };
  return (x(p.lon1) - x(p.lon0) + 1) * (y(p.lat0) - y(p.lat1) + 1);
}

export function planTerrainExpansion(
  d: TileMapData,
  projection: MapProjection,
  targets: readonly ExpansionTarget[],
  referenceCastles: readonly CastleInfo[],
  marginTiles = 12,
): TerrainExpansionPlan {
  const placed = [
    ...d.castles.map((c) => ({
      x: c.tile?.x ?? Math.floor(c.position.x / d.tileSize),
      y: c.tile?.y ?? Math.floor(c.position.y / d.tileSize),
    })),
    ...targets.map((t) => t.tile),
  ];
  const minX = Math.min(...placed.map((t) => t.x));
  const maxX = Math.max(...placed.map((t) => t.x));
  const minY = Math.min(...placed.map((t) => t.y));
  const maxY = Math.max(...placed.map((t) => t.y));
  const padWest = Math.max(0, marginTiles - minX);
  const padNorth = Math.max(0, marginTiles - minY);
  const padEast = Math.max(0, marginTiles - (d.columns - 1 - maxX));
  const padSouth = Math.max(0, marginTiles - (d.rows - 1 - maxY));
  const columns = d.columns + padWest + padEast;
  const rows = d.rows + padNorth + padSouth;
  const degPerTileLon = (projection.lon1 - projection.lon0) / d.columns;
  const degPerTileLat = (projection.lat1 - projection.lat0) / d.rows;
  const expanded: MapProjection = {
    ...projection,
    lon0: projection.lon0 - padWest * degPerTileLon,
    lon1: projection.lon1 + padEast * degPerTileLon,
    lat0: projection.lat0 - padSouth * degPerTileLat,
    lat1: projection.lat1 + padNorth * degPerTileLat,
  };
  const shift = (t: { x: number; y: number }) => ({ x: t.x + padWest, y: t.y + padNorth });
  const edge = (t: { x: number; y: number }) =>
    Math.min(t.x, t.y, columns - 1 - t.x, rows - 1 - t.y);
  const inBox = (p: MapProjection, lon: number, lat: number) =>
    lon >= p.lon0 && lon <= p.lon1 && lat >= p.lat0 && lat <= p.lat1;
  const newlyInBounds = referenceCastles
    .filter((c) => inBox(expanded, c.lon, c.lat) && !inBox(projection, c.lon, c.lat))
    .map((c) => ({
      id: c.id,
      name: c.name,
      tile: {
        x: Math.min(columns - 1, Math.floor(((c.lon - expanded.lon0) / (expanded.lon1 - expanded.lon0)) * columns)),
        y: Math.min(rows - 1, Math.floor(((expanded.lat1 - c.lat) / (expanded.lat1 - expanded.lat0)) * rows)),
      },
    }))
    .sort((a, b) => a.tile.y - b.tile.y || a.tile.x - b.tile.x);
  return {
    marginTiles,
    padWest,
    padNorth,
    padEast,
    padSouth,
    columns,
    rows,
    projection: expanded,
    unknownTileCount: columns * rows - d.columns * d.rows,
    gsiTilesBefore: slippyTileCount(projection, 10),
    gsiTilesAfter: slippyTileCount(expanded, 10),
    targets: targets.map((t) => {
      const tile = shift(t.tile);
      return { name: t.name, tile, edgeDistanceTiles: edge(tile) };
    }),
    newlyInBounds,
    notes: [
      "タイル尺度・投影（度/タイル）は不変で整数タイルのパディングのみ。既存地形・城・街道・区間端点は定数オフセットで1対1に移り、既存terrainRowsはそのまま埋め込める",
      "パディング部の地形生成は未実施。国土地理院標高タイル（DEM10B z=10、v3と同じ出典・出典記載のみで利用可）とNatural Earth海岸線で生成する想定、追加費用0円",
      "新規に範囲へ入る参考城は中間候補の提示のみ。年代・城主・家紋の照合と採用判断はCJ",
    ],
  };
}

/**
 * Embed the current terrainRows into the expanded grid, filling the
 * padded area with `fill` (unknown terrain). Used to prove the overlap
 * is byte-identical; the fill must be replaced by generated terrain
 * before any runtime use.
 */
export function embedTerrainRows(
  d: TileMapData,
  plan: TerrainExpansionPlan,
  fill = "?",
): string[] {
  const blank = fill.repeat(plan.columns);
  const rows: string[] = [];
  for (let y = 0; y < plan.rows; y++) {
    const srcY = y - plan.padNorth;
    if (srcY < 0 || srcY >= d.rows) {
      rows.push(blank);
    } else {
      rows.push(
        fill.repeat(plan.padWest) +
          (d.terrainRows[srcY] ?? "") +
          fill.repeat(plan.padEast),
      );
    }
  }
  return rows;
}
