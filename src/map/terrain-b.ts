// Wide-area terrain B (AK map lead, 2026-12-27).
//
// CJ's 2026-12-27 21:15 decision selected option B (pad north 12 /
// east 21, 117x128) as the next non-public terrain candidate, with
// acceptance conditions: existing terrain unchanged, integer shift
// for every castle/river/road endpoint, source version/range/hash
// recorded, no ungenerated symbols, castle positions and real paths
// plausible, 19-castle regression, runtime ZIP + 4 landscape sizes.
// This module validates the generated data file
// (data/tile-map-b.v1.json) against the conditions AK can check
// statically. Generation: the existing 96x116 terrainRows are
// embedded verbatim (shifted north 12); only the 3,840 padded tiles
// were newly classified from GSI DEM10B z=10 elevation tiles
// (x=903-912, y=395-405, 110 tiles incl. 9 HTTP 404 treated as
// all-NA; per-tile SHA-256 in the data file). Relief is p99-p1 of
// the in-tile elevation samples: that definition reproduces 96.2%
// of the v3 land/sea codes (max-min only 90.6%, over-calling
// mountains), so it is pinned in the data file. Rivers/lakes in the
// padded area were drawn 2026-12-28 from GSI experimental vector
// tiles: z=7 river lines (major rivers only; z>=8 adds every stream
// and would make ~30% of the padding R, vs 4.9% R density in v3)
// and z=10 waterarea polygons at >=50% tile coverage in clusters of
// >=2 (Kasumigaura/Kitaura). Sea and target-castle tiles are never
// overwritten. Runtime integration/regression remain CJ-side
// acceptance items. Planning
// data only: nothing in the runtime imports it, frozen v16 intact.
import type { TileMapData } from "./tile-map";

export interface TerrainBData {
  schemaVersion: number;
  status: string;
  columns: number;
  rows: number;
  padNorth: number;
  padEast: number;
  padWest: number;
  padSouth: number;
  projection: { type: string; lon0: number; lon1: number; lat0: number; lat1: number };
  terrainRows: string[];
  targetCastles: { name: string; tile: { x: number; y: number } }[];
  paddingCounts: Record<string, number>;
  water: {
    riverTilesApplied: number;
    lakeTilesApplied: number;
    bvmapRiverTiles: { z: number; x: number; y: number; status: number; sha256: string | null }[];
    bvmapLakeTiles: { z: number; x: number; y: number; status: number; sha256: string | null }[];
  };
  demTiles: { x: number; y: number; status: number; bytes: number; sha256: string | null }[];
}

/** Shift a current-grid tile onto the B grid. */
export function shiftToB(
  b: TerrainBData,
  t: { x: number; y: number },
): { x: number; y: number } {
  return { x: t.x + b.padWest, y: t.y + b.padNorth };
}

export function edgeDistance(b: TerrainBData, t: { x: number; y: number }): number {
  return Math.min(t.x, t.y, b.columns - 1 - t.x, b.rows - 1 - t.y);
}

/**
 * Static acceptance checks for the B terrain against the current
 * tile map. Returns issue strings; empty means all checks pass.
 */
export function validateTerrainB(b: TerrainBData, current: TileMapData): string[] {
  const issues: string[] = [];
  if (b.terrainRows.length !== b.rows) issues.push("terrainRows length != rows");
  b.terrainRows.forEach((r, y) => {
    if (r.length !== b.columns) issues.push(`row ${String(y)} width`);
    // No ungenerated symbols: only the six terrain codes may appear.
    if (/[^.MFRLS]/.test(r)) issues.push(`row ${String(y)} ungenerated/bad code`);
  });
  if (b.columns !== current.columns + b.padWest + b.padEast) issues.push("columns != current+pads");
  if (b.rows !== current.rows + b.padNorth + b.padSouth) issues.push("rows != current+pads");
  // Existing terrain embedded verbatim at the constant offset.
  for (let y = 0; y < current.rows; y++) {
    const slice = b.terrainRows[y + b.padNorth]?.slice(b.padWest, b.padWest + current.columns);
    if (slice !== current.terrainRows[y]) issues.push(`existing terrain row ${String(y)} changed`);
  }
  // Every existing castle and road tile shifts in bounds and off water.
  for (const c of current.castles) {
    const t = shiftToB(b, {
      x: c.tile?.x ?? Math.floor(c.position.x / current.tileSize),
      y: c.tile?.y ?? Math.floor(c.position.y / current.tileSize),
    });
    const code = b.terrainRows[t.y]?.[t.x];
    if (code === undefined || code === "S" || code === "L") issues.push(`${c.id} shifted onto water/OOB`);
  }
  for (const [x, y] of current.roadTiles) {
    const t = shiftToB(b, { x, y });
    const code = b.terrainRows[t.y]?.[t.x];
    if (code === undefined || code === "S" || code === "L") {
      issues.push(`roadTile ${String(x)},${String(y)} shifted onto water/OOB`);
    }
  }
  // The four castles B was chosen for: on land with >=12-tile margin.
  for (const c of b.targetCastles) {
    const code = b.terrainRows[c.tile.y]?.[c.tile.x];
    if (code === undefined || code === "S" || code === "L" || code === "R") {
      issues.push(`${c.name} not on land`);
    }
    if (edgeDistance(b, c.tile) < 12) issues.push(`${c.name} margin < 12`);
  }
  // Padded-tile census matches the recorded counts and total.
  const census: Record<string, number> = {};
  let padded = 0;
  for (let y = 0; y < b.rows; y++) {
    for (let x = 0; x < b.columns; x++) {
      const inside =
        x >= b.padWest && x < b.padWest + current.columns &&
        y >= b.padNorth && y < b.padNorth + current.rows;
      if (inside) continue;
      padded++;
      const code = b.terrainRows[y]?.[x] ?? "?";
      census[code] = (census[code] ?? 0) + 1;
    }
  }
  if (padded !== b.columns * b.rows - current.columns * current.rows) {
    issues.push("padded tile count mismatch");
  }
  for (const [code, n] of Object.entries(b.paddingCounts)) {
    if (census[code] !== n) issues.push(`padding census ${code} ${String(census[code])} != ${String(n)}`);
  }
  // Water drawing census matches the recorded applied counts, and
  // no target castle sits on a river/lake tile.
  if (census.R !== b.water.riverTilesApplied) issues.push("river census != applied");
  if (census.L !== b.water.lakeTilesApplied) issues.push("lake census != applied");
  if (b.water.bvmapRiverTiles.length !== 6) issues.push("bvmap river tiles != 6");
  if (b.water.bvmapLakeTiles.length !== 110) issues.push("bvmap lake tiles != 110");
  for (const t of [...b.water.bvmapRiverTiles, ...b.water.bvmapLakeTiles]) {
    if (t.status === 200 && t.sha256 === null) {
      issues.push(`bvmap tile z${String(t.z)} ${String(t.x)},${String(t.y)} missing hash`);
    }
  }
  // DEM source manifest: full 10x11 range, hashes for fetched tiles.
  if (b.demTiles.length !== 110) issues.push("demTiles != 110");
  for (const t of b.demTiles) {
    if (t.status === 200 && (t.sha256 === null || t.bytes <= 0)) {
      issues.push(`dem tile ${String(t.x)},${String(t.y)} missing hash/bytes`);
    }
    if (t.status === 404 && t.sha256 !== null) {
      issues.push(`dem tile ${String(t.x)},${String(t.y)} 404 with hash`);
    }
  }
  return issues;
}
