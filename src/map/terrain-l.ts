// Terrain L (AK map lead, 2027-01-01, MAP-141).
//
// Generates the MAP-140 Hizen/Chikugo extension spec: terrain K
// (397x208) embedded verbatim at offset (8, 0), west 8 and south
// 40 new tiles classified with the identical GSI DEM +
// experimental_bvmap pipeline and thresholds as terrains B-K
// (tools/generate_terrain_l.py, manifests in data/tile-map-l.v1.json;
// regeneration from cache exact). Census and candidate codes are
// recorded in the data file and pinned by terrain-l.test.ts.
// Planning data only: nothing in the runtime imports it, frozen
// v16 / game rules / formal values unchanged, adoption is CJ's
// call.
import type { TerrainCData } from "./terrain-c";

export type TerrainLData = TerrainCData;

/** Shift a terrain-K tile onto the L grid. */
export function shiftToL(
  f: TerrainLData,
  t: { x: number; y: number },
): { x: number; y: number } {
  return { x: t.x + f.padWest, y: t.y + f.padNorth };
}

/**
 * Static acceptance checks for terrain L against terrain K.
 * Returns issue strings; empty means all checks pass.
 */
export function validateTerrainL(f: TerrainLData, e: TerrainCData): string[] {
  const issues: string[] = [];
  if (f.terrainRows.length !== f.rows) issues.push("terrainRows length != rows");
  f.terrainRows.forEach((r, y) => {
    if (r.length !== f.columns) issues.push(`row ${String(y)} width`);
    if (/[^.MFRLS]/.test(r)) issues.push(`row ${String(y)} ungenerated/bad code`);
  });
  if (f.columns !== e.columns + f.padWest + f.padEast) issues.push("columns != K+pads");
  if (f.rows !== e.rows + f.padNorth + f.padSouth) issues.push("rows != K+pads");
  // Terrain K embedded verbatim at the constant offset.
  for (let y = 0; y < e.rows; y++) {
    const slice = f.terrainRows[y + f.padNorth]?.slice(f.padWest, f.padWest + e.columns);
    if (slice !== e.terrainRows[y]) issues.push(`terrain K row ${String(y)} changed`);
  }
  // Padding census matches the rows.
  const census: Record<string, number> = {};
  for (let y = 0; y < f.rows; y++) {
    for (let x = 0; x < f.columns; x++) {
      const inE = x >= f.padWest && x < f.padWest + e.columns
        && y >= f.padNorth && y < f.padNorth + e.rows;
      if (!inE) {
        const code = f.terrainRows[y]?.[x] ?? "?";
        census[code] = (census[code] ?? 0) + 1;
      }
    }
  }
  for (const code of Object.keys(f.paddingCounts)) {
    if (census[code] !== f.paddingCounts[code]) {
      issues.push(`paddingCounts ${code}: ${String(census[code])} != ${String(f.paddingCounts[code])}`);
    }
  }
  // Candidates on land, >=12 from the border.
  for (const castle of f.targetCastles) {
    const { x, y } = castle.tile;
    const code = f.terrainRows[y]?.[x];
    if (code === undefined || "SLR".includes(code)) {
      issues.push(`${castle.name} on non-land tile ${String(code)}`);
    }
    if (f.candidateTileCodes[castle.name] !== code) {
      issues.push(`${castle.name} candidateTileCodes mismatch`);
    }
    const edge = Math.min(x, y, f.columns - 1 - x, f.rows - 1 - y);
    if (edge < 12) issues.push(`${castle.name} edge distance ${String(edge)} < 12`);
  }
  // Source manifests cover the full fetch ranges.
  if (f.demTiles.length !== 693) issues.push("demTiles != 693 (x880-912, y395-415)");
  if (f.water.bvmapRiverTiles.length !== 15) issues.push("bvmapRiverTiles != 15");
  if (f.water.bvmapLakeTiles.length !== 693) issues.push("bvmapLakeTiles != 693");
  return issues;
}
