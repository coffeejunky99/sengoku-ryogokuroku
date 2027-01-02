// Terrain N (AK map lead, 2027-01-02, MAP-149).
//
// Generates the MAP-148 Satsuma/Hyuga/Osumi extension spec: terrain
// M (405x272) embedded verbatim at offset (0, 0), south 32 new
// tiles classified with the identical GSI DEM + experimental_bvmap
// pipeline and thresholds as terrains B-M
// (tools/generate_terrain_n.py, manifests in data/tile-map-n.v1.json;
// regeneration from cache exact). Census and candidate codes are
// recorded in the data file and pinned by terrain-n.test.ts.
// Planning data only: nothing in the runtime imports it, frozen
// v16 / game rules / formal values unchanged, adoption is CJ's
// call. This completes candidate terrain coverage to the southern
// tip of Kyushu.
//
// Candidate land check: nine of ten candidates are on land (Obi,
// Shibushi, Kouyama, Uchi and Chiran in the new southern strip).
// Miyakonojo (56,269) projects onto a river tile in the embedded
// terrain M -- the same projection-anchor situation seen before
// (e.g. Hitoyoshi/Oka in MAP-145). It is NOT silently moved; the
// nearest land tile below is a proposal for CJ to adopt or reject.
import type { TerrainCData } from "./terrain-c";

export type TerrainNData = TerrainCData;

/** Nearest-land proposal for the one river-tile candidate. */
export const TERRAIN_N_SUGGESTED_LAND = [
  // Plain, 1 tile west; (58,269) plain 2 tiles east across the
  // river line is the alternative for CJ.
  { name: "都之城", projected: { x: 56, y: 269 }, suggested: { x: 55, y: 269 } },
] as const;

/** Shift a terrain-M tile onto the N grid. */
export function shiftToN(
  f: TerrainNData,
  t: { x: number; y: number },
): { x: number; y: number } {
  return { x: t.x + f.padWest, y: t.y + f.padNorth };
}

/**
 * Static acceptance checks for terrain N against terrain M.
 * Returns issue strings; empty means all checks pass. River-tile
 * candidates are not issues here (see TERRAIN_N_SUGGESTED_LAND);
 * sea/lake candidates are.
 */
export function validateTerrainN(f: TerrainNData, e: TerrainCData): string[] {
  const issues: string[] = [];
  if (f.terrainRows.length !== f.rows) issues.push("terrainRows length != rows");
  f.terrainRows.forEach((r, y) => {
    if (r.length !== f.columns) issues.push(`row ${String(y)} width`);
    if (/[^.MFRLS]/.test(r)) issues.push(`row ${String(y)} ungenerated/bad code`);
  });
  if (f.columns !== e.columns + f.padWest + f.padEast) issues.push("columns != M+pads");
  if (f.rows !== e.rows + f.padNorth + f.padSouth) issues.push("rows != M+pads");
  // Terrain M embedded verbatim at the constant offset.
  for (let y = 0; y < e.rows; y++) {
    const slice = f.terrainRows[y + f.padNorth]?.slice(f.padWest, f.padWest + e.columns);
    if (slice !== e.terrainRows[y]) issues.push(`terrain M row ${String(y)} changed`);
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
  // Candidates not on sea/lake, >=12 from the border.
  for (const castle of f.targetCastles) {
    const { x, y } = castle.tile;
    const code = f.terrainRows[y]?.[x];
    if (code === undefined || "SL".includes(code)) {
      issues.push(`${castle.name} on water tile ${String(code)}`);
    }
    if (f.candidateTileCodes[castle.name] !== code) {
      issues.push(`${castle.name} candidateTileCodes mismatch`);
    }
    const edge = Math.min(x, y, f.columns - 1 - x, f.rows - 1 - y);
    if (edge < 12) issues.push(`${castle.name} edge distance ${String(edge)} < 12`);
  }
  // Suggested land tiles really are land.
  for (const s of TERRAIN_N_SUGGESTED_LAND) {
    const code = f.terrainRows[s.suggested.y]?.[s.suggested.x];
    if (code === undefined || "SLR".includes(code)) {
      issues.push(`${s.name} suggested tile not land: ${String(code)}`);
    }
  }
  // Source manifests cover the full fetch ranges.
  if (f.demTiles.length !== 825) issues.push("demTiles != 825 (x880-912, y395-419)");
  if (f.water.bvmapRiverTiles.length !== 20) issues.push("bvmapRiverTiles != 20");
  if (f.water.bvmapLakeTiles.length !== 825) issues.push("bvmapLakeTiles != 825");
  return issues;
}
