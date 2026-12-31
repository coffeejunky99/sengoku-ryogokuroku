// Terrain H (AK map lead, 2026-12-31, MAP-128).
//
// Generates the MAP-127 Bitchu/Bingo/Inaba extension spec:
// terrain G (269x168) embedded verbatim at offset (32, 0), west 32
// new tiles classified with the identical GSI DEM +
// experimental_bvmap pipeline and thresholds as terrains B/C/D/E/F/G
// (tools/generate_terrain_h.py, manifests in data/tile-map-h.v1.json;
// regeneration from cache exact). Census and candidate codes are
// recorded in the data file and pinned by terrain-h.test.ts.
// Five candidates are on land; Bitchu-Matsuyama's projection
// (44,134) is a river tile inherited from terrain G (Takahashi
// river), so the nearest land tile (45,134) forest is recorded
// as a suggestion for CJ, not silently substituted (same
// handling as Shoryuji in MAP-119).
// Planning data only: nothing in the runtime imports it, frozen v16 /
// game rules / formal values unchanged, adoption is CJ's call.
import type { TerrainCData } from "./terrain-c";

export type TerrainHData = TerrainCData;

/** Bitchu-Matsuyama projection is river; suggested tile for CJ. */
export const BITCHU_MATSUYAMA_SUGGESTED_TILE = { x: 45, y: 134 } as const;

/** Shift a terrain-G tile onto the H grid. */
export function shiftToH(
  f: TerrainHData,
  t: { x: number; y: number },
): { x: number; y: number } {
  return { x: t.x + f.padWest, y: t.y + f.padNorth };
}

/**
 * Static acceptance checks for terrain H against terrain G.
 * Returns issue strings; empty means all checks pass.
 */
export function validateTerrainH(f: TerrainHData, e: TerrainCData): string[] {
  const issues: string[] = [];
  if (f.terrainRows.length !== f.rows) issues.push("terrainRows length != rows");
  f.terrainRows.forEach((r, y) => {
    if (r.length !== f.columns) issues.push(`row ${String(y)} width`);
    if (/[^.MFRLS]/.test(r)) issues.push(`row ${String(y)} ungenerated/bad code`);
  });
  if (f.columns !== e.columns + f.padWest + f.padEast) issues.push("columns != G+pads");
  if (f.rows !== e.rows + f.padNorth + f.padSouth) issues.push("rows != G+pads");
  // Terrain G embedded verbatim at the constant offset.
  for (let y = 0; y < e.rows; y++) {
    const slice = f.terrainRows[y + f.padNorth]?.slice(f.padWest, f.padWest + e.columns);
    if (slice !== e.terrainRows[y]) issues.push(`terrain G row ${String(y)} changed`);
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
  // Candidates on land, >=12 from the border; Bitchu-Matsuyama
  // is the one documented exception (river projection).
  for (const castle of f.targetCastles) {
    const { x, y } = castle.tile;
    const code = f.terrainRows[y]?.[x];
    if (castle.name === "備中松山城") {
      if (code !== "R") issues.push(`備中松山城 expected river projection, got ${String(code)}`);
      const s = f.terrainRows[BITCHU_MATSUYAMA_SUGGESTED_TILE.y]
        ?.[BITCHU_MATSUYAMA_SUGGESTED_TILE.x];
      if (s === undefined || "SLR".includes(s)) {
        issues.push(`備中松山城 suggested tile non-land ${String(s)}`);
      }
    } else if (code === undefined || "SLR".includes(code)) {
      issues.push(`${castle.name} on non-land tile ${String(code)}`);
    }
    if (f.candidateTileCodes[castle.name] !== code) {
      issues.push(`${castle.name} candidateTileCodes mismatch`);
    }
    const edge = Math.min(x, y, f.columns - 1 - x, f.rows - 1 - y);
    if (edge < 12) issues.push(`${castle.name} edge distance ${String(edge)} < 12`);
  }
  // Source manifests cover the full fetch ranges.
  if (f.demTiles.length !== 350) issues.push("demTiles != 350 (x888-912, y395-408)");
  if (f.water.bvmapRiverTiles.length !== 12) issues.push("bvmapRiverTiles != 12");
  if (f.water.bvmapLakeTiles.length !== 350) issues.push("bvmapLakeTiles != 350");
  return issues;
}
