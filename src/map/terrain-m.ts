// Terrain M (AK map lead, 2027-01-01, MAP-145).
//
// Generates the MAP-144 Higo/Bungo extension spec: terrain L
// (405x248) embedded verbatim at offset (0, 0), south 24 new tiles
// classified with the identical GSI DEM + experimental_bvmap
// pipeline and thresholds as terrains B-L
// (tools/generate_terrain_m.py, manifests in data/tile-map-m.v1.json;
// regeneration from cache exact). Census and candidate codes are
// recorded in the data file and pinned by terrain-m.test.ts.
// Planning data only: nothing in the runtime imports it, frozen
// v16 / game rules / formal values unchanged, adoption is CJ's
// call.
//
// Candidate land check: six of eight candidates are on land
// (Minamata, the only one in the new southern strip, is forest).
// Hitoyoshi (46,247) and Oka (69,214) project onto river tiles in
// the embedded terrain L -- the same projection-anchor situation
// seen before (e.g. Tsutsujigasaki/Takato in MAP-114). They are
// NOT silently moved; the nearest land tiles below are proposals
// for CJ to adopt or reject.
import type { TerrainCData } from "./terrain-c";

export type TerrainMData = TerrainCData;

/** Nearest-land proposals for the two river-tile candidates. */
export const TERRAIN_M_SUGGESTED_LAND = [
  // Plain, 1 tile north across the Kuma river line; the castle is
  // historically on the south bank, so (46,249) forest, 2 tiles
  // south, is the south-bank alternative for CJ.
  { name: "人吉城", projected: { x: 46, y: 247 }, suggested: { x: 46, y: 246 } },
  // Plain, 1 tile west; (69,213) plain 1 tile north is equivalent.
  { name: "岡城", projected: { x: 69, y: 214 }, suggested: { x: 68, y: 214 } },
] as const;

/** Shift a terrain-L tile onto the M grid. */
export function shiftToM(
  f: TerrainMData,
  t: { x: number; y: number },
): { x: number; y: number } {
  return { x: t.x + f.padWest, y: t.y + f.padNorth };
}

/**
 * Static acceptance checks for terrain M against terrain L.
 * Returns issue strings; empty means all checks pass. River-tile
 * candidates are not issues here (see TERRAIN_M_SUGGESTED_LAND);
 * sea/lake candidates are.
 */
export function validateTerrainM(f: TerrainMData, e: TerrainCData): string[] {
  const issues: string[] = [];
  if (f.terrainRows.length !== f.rows) issues.push("terrainRows length != rows");
  f.terrainRows.forEach((r, y) => {
    if (r.length !== f.columns) issues.push(`row ${String(y)} width`);
    if (/[^.MFRLS]/.test(r)) issues.push(`row ${String(y)} ungenerated/bad code`);
  });
  if (f.columns !== e.columns + f.padWest + f.padEast) issues.push("columns != L+pads");
  if (f.rows !== e.rows + f.padNorth + f.padSouth) issues.push("rows != L+pads");
  // Terrain L embedded verbatim at the constant offset.
  for (let y = 0; y < e.rows; y++) {
    const slice = f.terrainRows[y + f.padNorth]?.slice(f.padWest, f.padWest + e.columns);
    if (slice !== e.terrainRows[y]) issues.push(`terrain L row ${String(y)} changed`);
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
  for (const s of TERRAIN_M_SUGGESTED_LAND) {
    const code = f.terrainRows[s.suggested.y]?.[s.suggested.x];
    if (code === undefined || "SLR".includes(code)) {
      issues.push(`${s.name} suggested tile not land: ${String(code)}`);
    }
  }
  // Source manifests cover the full fetch ranges.
  if (f.demTiles.length !== 726) issues.push("demTiles != 726 (x880-912, y395-416)");
  if (f.water.bvmapRiverTiles.length !== 20) issues.push("bvmapRiverTiles != 20");
  if (f.water.bvmapLakeTiles.length !== 726) issues.push("bvmapLakeTiles != 726");
  return issues;
}
