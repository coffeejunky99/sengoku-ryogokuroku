// Terrain D (AK map lead, 2026-12-30, MAP-116).
//
// Generates the MAP-115 Mino/Omi extension spec: terrain C (157x152)
// embedded verbatim at offset (32, 0), west 32 new tiles classified
// with the identical GSI DEM + experimental_bvmap pipeline and
// thresholds as terrains B/C (tools/generate_terrain_d.py, manifests
// in data/tile-map-d.v1.json). Lake Biwa appears as 109 lake tiles
// in the new strip; Sakamoto sits on plain directly west of it.
// Five of six candidates land on land; Naegi's straight-projection
// tile (69,103) is a river tile inside the embedded terrain-C area
// (Kiso river), so the nearest land tile (69,102) forest -- fitting
// the mountain castle -- is recorded as a suggestion for CJ, not
// silently substituted. Planning data only: nothing in the runtime
// imports it, frozen v16 / game rules / formal values unchanged,
// adoption is CJ's call.
import type { TerrainCData } from "./terrain-c";

export type TerrainDData = TerrainCData;

/** Naegi projection tile is river; suggested placement for CJ. */
export const NAEGI_SUGGESTED_TILE = { x: 69, y: 102 } as const;

/** Shift a terrain-C tile onto the D grid. */
export function shiftToD(
  d: TerrainDData,
  t: { x: number; y: number },
): { x: number; y: number } {
  return { x: t.x + d.padWest, y: t.y + d.padNorth };
}

/**
 * Static acceptance checks for terrain D against terrain C.
 * Returns issue strings; empty means all checks pass.
 */
export function validateTerrainD(d: TerrainDData, c: TerrainCData): string[] {
  const issues: string[] = [];
  if (d.terrainRows.length !== d.rows) issues.push("terrainRows length != rows");
  d.terrainRows.forEach((r, y) => {
    if (r.length !== d.columns) issues.push(`row ${String(y)} width`);
    if (/[^.MFRLS]/.test(r)) issues.push(`row ${String(y)} ungenerated/bad code`);
  });
  if (d.columns !== c.columns + d.padWest + d.padEast) issues.push("columns != C+pads");
  if (d.rows !== c.rows + d.padNorth + d.padSouth) issues.push("rows != C+pads");
  // Terrain C embedded verbatim at the constant offset.
  for (let y = 0; y < c.rows; y++) {
    const slice = d.terrainRows[y + d.padNorth]?.slice(d.padWest, d.padWest + c.columns);
    if (slice !== c.terrainRows[y]) issues.push(`terrain C row ${String(y)} changed`);
  }
  // Padding census matches the rows.
  const census: Record<string, number> = {};
  for (let y = 0; y < d.rows; y++) {
    for (let x = 0; x < d.columns; x++) {
      const inC = x >= d.padWest && x < d.padWest + c.columns
        && y >= d.padNorth && y < d.padNorth + c.rows;
      if (!inC) {
        const code = d.terrainRows[y]?.[x] ?? "?";
        census[code] = (census[code] ?? 0) + 1;
      }
    }
  }
  for (const code of Object.keys(d.paddingCounts)) {
    if (census[code] !== d.paddingCounts[code]) {
      issues.push(`paddingCounts ${code}: ${String(census[code])} != ${String(d.paddingCounts[code])}`);
    }
  }
  // Candidates on land, >=12 from the border; Naegi is the one
  // documented exception (river projection, suggested tile is land).
  for (const castle of d.targetCastles) {
    const { x, y } = castle.tile;
    const code = d.terrainRows[y]?.[x];
    if (castle.name === "苗木城") {
      if (code !== "R") issues.push(`苗木城 expected river projection, got ${String(code)}`);
      const s = d.terrainRows[NAEGI_SUGGESTED_TILE.y]?.[NAEGI_SUGGESTED_TILE.x];
      if (s === undefined || "SLR".includes(s)) {
        issues.push(`苗木城 suggested tile non-land ${String(s)}`);
      }
    } else if (code === undefined || "SLR".includes(code)) {
      issues.push(`${castle.name} on non-land tile ${String(code)}`);
    }
    if (d.candidateTileCodes[castle.name] !== code) {
      issues.push(`${castle.name} candidateTileCodes mismatch`);
    }
    const edge = Math.min(x, y, d.columns - 1 - x, d.rows - 1 - y);
    if (edge < 12) issues.push(`${castle.name} edge distance ${String(edge)} < 12`);
  }
  // Source manifests cover the full fetch ranges.
  if (d.demTiles.length !== 208) issues.push("demTiles != 208 (x897-912, y395-407)");
  if (d.water.bvmapRiverTiles.length !== 6) issues.push("bvmapRiverTiles != 6");
  if (d.water.bvmapLakeTiles.length !== 208) issues.push("bvmapLakeTiles != 208");
  return issues;
}
