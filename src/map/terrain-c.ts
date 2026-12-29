// Terrain C (AK map lead, 2026-12-29, MAP-113).
//
// Generates the MAP-112 Tokai extension spec: terrain B (117x128)
// embedded verbatim at offset (40, 0), west 40 / south 24 new tiles
// classified with the identical GSI DEM + experimental_bvmap
// pipeline and thresholds as terrain B (tools/generate_terrain_c.py,
// manifests in data/tile-map-c.v1.json). All six Tokai candidates
// land on land tiles (Gifu F, the rest plain). Planning data only:
// nothing in the runtime imports it, frozen v16 / game rules /
// formal values unchanged, adoption is CJ's call.
import type { TerrainBData } from "./terrain-b";

export interface TerrainCData {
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
  candidateTileCodes: Record<string, string>;
  paddingCounts: Record<string, number>;
  water: {
    riverTilesApplied: number;
    lakeTilesApplied: number;
    riverTilesRaw: number;
    bvmapRiverTiles: { z: number; x: number; y: number; status: number; sha256: string | null }[];
    bvmapLakeTiles: { z: number; x: number; y: number; status: number; sha256: string | null }[];
  };
  demTiles: { x: number; y: number; status: number; bytes: number; sha256: string | null }[];
}

/** Shift a terrain-B tile onto the C grid. */
export function shiftToC(
  c: TerrainCData,
  t: { x: number; y: number },
): { x: number; y: number } {
  return { x: t.x + c.padWest, y: t.y + c.padNorth };
}

/**
 * Static acceptance checks for terrain C against terrain B.
 * Returns issue strings; empty means all checks pass.
 */
export function validateTerrainC(c: TerrainCData, b: TerrainBData): string[] {
  const issues: string[] = [];
  if (c.terrainRows.length !== c.rows) issues.push("terrainRows length != rows");
  c.terrainRows.forEach((r, y) => {
    if (r.length !== c.columns) issues.push(`row ${String(y)} width`);
    if (/[^.MFRLS]/.test(r)) issues.push(`row ${String(y)} ungenerated/bad code`);
  });
  if (c.columns !== b.columns + c.padWest + c.padEast) issues.push("columns != B+pads");
  if (c.rows !== b.rows + c.padNorth + c.padSouth) issues.push("rows != B+pads");
  // Terrain B embedded verbatim at the constant offset.
  for (let y = 0; y < b.rows; y++) {
    const slice = c.terrainRows[y + c.padNorth]?.slice(c.padWest, c.padWest + b.columns);
    if (slice !== b.terrainRows[y]) issues.push(`terrain B row ${String(y)} changed`);
  }
  // Padding census matches the rows.
  const census: Record<string, number> = {};
  for (let y = 0; y < c.rows; y++) {
    for (let x = 0; x < c.columns; x++) {
      const inB = x >= c.padWest && x < c.padWest + b.columns
        && y >= c.padNorth && y < c.padNorth + b.rows;
      if (!inB) {
        const code = c.terrainRows[y]?.[x] ?? "?";
        census[code] = (census[code] ?? 0) + 1;
      }
    }
  }
  for (const code of Object.keys(c.paddingCounts)) {
    if (census[code] !== c.paddingCounts[code]) {
      issues.push(`paddingCounts ${code}: ${String(census[code])} != ${String(c.paddingCounts[code])}`);
    }
  }
  // Every Tokai candidate sits on a land tile, >=12 from the border.
  for (const castle of c.targetCastles) {
    const { x, y } = castle.tile;
    const code = c.terrainRows[y]?.[x];
    if (code === undefined || "SLR".includes(code)) {
      issues.push(`${castle.name} on non-land tile ${String(code)}`);
    }
    if (c.candidateTileCodes[castle.name] !== code) {
      issues.push(`${castle.name} candidateTileCodes mismatch`);
    }
    const edge = Math.min(x, y, c.columns - 1 - x, c.rows - 1 - y);
    if (edge < 12) issues.push(`${castle.name} edge distance ${String(edge)} < 12`);
  }
  // Source manifests cover the full fetch ranges.
  if (c.demTiles.length !== 169) issues.push("demTiles != 169 (x900-912, y395-407)");
  if (c.water.bvmapRiverTiles.length !== 6) issues.push("bvmapRiverTiles != 6");
  if (c.water.bvmapLakeTiles.length !== 169) issues.push("bvmapLakeTiles != 169");
  return issues;
}
