// Stage-1 map expansion planning (AK map lead, 2026-12-27).
//
// The user playtested the frozen v16 build and directed: make the game
// playable on the whole map in this direction, adding battle/diplomacy/
// domestic affairs. CJ owns game state and integration; AK owns the map.
// This module is planning data only: it does not change game rules, the
// frozen v16 build, or the existing 10-castle playtest map, and nothing in
// the runtime imports it yet.
//
// Stage 1 = castles from the nationwide reference dataset
// (data/castles-japan.json) that already fall inside the current tile map's
// projection bounds, so they can be added on the existing real-terrain tiles
// before any nationwide tile generation. Each candidate is projected from
// its historical lat/lon and flagged with the issues CJ/AK must resolve
// before it becomes a playable castle (water/river tile, map edge, missing
// kamon, composite faction label, too close to an existing castle).
import type { CastleInfo } from "./castles";
import type { TerrainCode, TileMapData } from "./tile-map";

export interface MapProjection {
  type: "equirectangular";
  lon0: number;
  lon1: number;
  lat0: number;
  lat1: number;
}

export type ExpansionIssue =
  | "on-water" // sea/lake tile: cannot place, needs tile adjustment
  | "on-river" // river tile: existing castles avoid these by 1 tile
  | "near-edge" // within 2 tiles of the map border: territory/roads truncated
  | "kamon-unconfirmed" // no confirmed kamon for the faction flag
  | "faction-composite" // faction label mixes several houses; needs CJ normalisation
  | "close-to-existing" // within 2 tiles of an existing playtest castle
  | "duplicate-tile"; // shares a tile with another candidate

export interface ExpansionCandidate {
  castleId: string;
  name: string;
  /** True for the 10 castles already on the playtest map. */
  existing: boolean;
  lat: number;
  lon: number;
  /** Tile from straight equirectangular projection of lat/lon. */
  tile: { x: number; y: number };
  terrain: TerrainCode;
  /** Nearest land tile (plain/forest/mountain) within radius 3, if the
   *  projected tile is water/river; null when not needed or none found. */
  suggestedTile: { x: number; y: number; terrain: TerrainCode } | null;
  /** Tiles to the closest map border. */
  edgeDistanceTiles: number;
  faction: string | null;
  kamon: string | null;
  issues: ExpansionIssue[];
}

const LAND: ReadonlySet<string> = new Set([".", "F", "M"]);

export function projectToTile(
  p: MapProjection,
  columns: number,
  rows: number,
  lon: number,
  lat: number,
): { x: number; y: number } | null {
  if (lon < p.lon0 || lon > p.lon1 || lat < p.lat0 || lat > p.lat1) return null;
  const x = Math.min(columns - 1, Math.floor(((lon - p.lon0) / (p.lon1 - p.lon0)) * columns));
  const y = Math.min(rows - 1, Math.floor(((p.lat1 - lat) / (p.lat1 - p.lat0)) * rows));
  return { x, y };
}

function nearestLandTile(
  d: TileMapData,
  cx: number,
  cy: number,
  maxRadius = 3,
): { x: number; y: number; terrain: TerrainCode } | null {
  let best: { x: number; y: number; terrain: TerrainCode; dist: number } | null = null;
  for (let y = cy - maxRadius; y <= cy + maxRadius; y++) {
    for (let x = cx - maxRadius; x <= cx + maxRadius; x++) {
      if (x < 0 || y < 0 || x >= d.columns || y >= d.rows) continue;
      const terrain = d.terrainRows[y]?.[x] as TerrainCode | undefined;
      if (!terrain || !LAND.has(terrain)) continue;
      const dist = Math.hypot(x - cx, y - cy);
      if (!best || dist < best.dist) best = { x, y, terrain, dist };
    }
  }
  return best ? { x: best.x, y: best.y, terrain: best.terrain } : null;
}

/**
 * All reference castles inside the current map bounds, projected to tiles.
 * `existingNames` are the playtest castles already placed (their placed
 * tiles may sit 1 tile off the straight projection to avoid water; that
 * offset is expected and not an issue).
 */
export function planStage1Expansion(
  castles: readonly CastleInfo[],
  d: TileMapData,
  projection: MapProjection,
): ExpansionCandidate[] {
  const existingTiles = d.castles.map((c) => ({
    name: c.name,
    x: c.tile?.x ?? Math.floor(c.position.x / d.tileSize),
    y: c.tile?.y ?? Math.floor(c.position.y / d.tileSize),
  }));
  // Reference names may carry a disambiguating suffix (松山城（武蔵） vs 松山城).
  const baseName = (name: string) => name.replace(/（[^）]*）$/, "");
  const existingNames = new Set(existingTiles.map((c) => baseName(c.name)));

  const candidates: ExpansionCandidate[] = [];
  for (const c of castles) {
    const tile = projectToTile(projection, d.columns, d.rows, c.lon, c.lat);
    if (!tile) continue;
    const terrain = (d.terrainRows[tile.y]?.[tile.x] ?? "S") as TerrainCode;
    const edgeDistanceTiles = Math.min(tile.x, tile.y, d.columns - 1 - tile.x, d.rows - 1 - tile.y);
    const existing = existingNames.has(baseName(c.name));
    const issues: ExpansionIssue[] = [];
    if (terrain === "S" || terrain === "L") issues.push("on-water");
    if (terrain === "R") issues.push("on-river");
    if (edgeDistanceTiles <= 2) issues.push("near-edge");
    if (!c.kamon) issues.push("kamon-unconfirmed");
    if (c.faction?.includes("・")) issues.push("faction-composite");
    if (
      !existing &&
      existingTiles.some((e) => Math.max(Math.abs(e.x - tile.x), Math.abs(e.y - tile.y)) <= 2)
    )
      issues.push("close-to-existing");
    candidates.push({
      castleId: c.id,
      name: c.name,
      existing,
      lat: c.lat,
      lon: c.lon,
      tile,
      terrain,
      suggestedTile:
        terrain === "S" || terrain === "L" || terrain === "R"
          ? nearestLandTile(d, tile.x, tile.y)
          : null,
      edgeDistanceTiles,
      faction: c.faction,
      kamon: c.kamon,
      issues,
    });
  }
  const tileCounts = new Map<string, number>();
  for (const c of candidates) {
    const key = `${String(c.tile.x)},${String(c.tile.y)}`;
    tileCounts.set(key, (tileCounts.get(key) ?? 0) + 1);
  }
  for (const c of candidates) {
    if ((tileCounts.get(`${String(c.tile.x)},${String(c.tile.y)}`) ?? 0) > 1)
      c.issues.push("duplicate-tile");
  }
  return candidates.sort((a, b) => a.tile.y - b.tile.y || a.tile.x - b.tile.x);
}
