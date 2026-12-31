// Terrain I (AK map lead, 2026-12-31, MAP-131).
//
// Generates the MAP-130 Aki/Izumo/Hoki/Iwami extension spec:
// terrain H (301x168) embedded verbatim at offset (32, 0), west 32
// new tiles classified with the identical GSI DEM +
// experimental_bvmap pipeline and thresholds as terrains B-H
// (tools/generate_terrain_i.py, manifests in data/tile-map-i.v1.json;
// regeneration from cache exact). Census and candidate codes are
// recorded in the data file and pinned by terrain-i.test.ts.
// Five candidates are on land (all forest); Yoshida-Koriyama's
// projection (43,140) is a river tile inherited from terrain H, so
// the nearest land tile west (42,140) forest is recorded as a
// suggestion for CJ, not silently substituted (same handling as
// Bitchu-Matsuyama in MAP-128).
// Planning data only: nothing in the runtime imports it, frozen v16 /
// game rules / formal values unchanged, adoption is CJ's call.
import type { TerrainCData } from "./terrain-c";

export type TerrainIData = TerrainCData;

/** Yoshida-Koriyama projection is river; suggested tile for CJ. */
export const YOSHIDA_KORIYAMA_SUGGESTED_TILE = { x: 42, y: 140 } as const;

/** Shift a terrain-H tile onto the I grid. */
export function shiftToI(
  f: TerrainIData,
  t: { x: number; y: number },
): { x: number; y: number } {
  return { x: t.x + f.padWest, y: t.y + f.padNorth };
}

/**
 * Static acceptance checks for terrain I against terrain H.
 * Returns issue strings; empty means all checks pass.
 */
export function validateTerrainI(f: TerrainIData, e: TerrainCData): string[] {
  const issues: string[] = [];
  if (f.terrainRows.length !== f.rows) issues.push("terrainRows length != rows");
  f.terrainRows.forEach((r, y) => {
    if (r.length !== f.columns) issues.push(`row ${String(y)} width`);
    if (/[^.MFRLS]/.test(r)) issues.push(`row ${String(y)} ungenerated/bad code`);
  });
  if (f.columns !== e.columns + f.padWest + f.padEast) issues.push("columns != H+pads");
  if (f.rows !== e.rows + f.padNorth + f.padSouth) issues.push("rows != H+pads");
  // Terrain H embedded verbatim at the constant offset.
  for (let y = 0; y < e.rows; y++) {
    const slice = f.terrainRows[y + f.padNorth]?.slice(f.padWest, f.padWest + e.columns);
    if (slice !== e.terrainRows[y]) issues.push(`terrain H row ${String(y)} changed`);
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
  // Candidates on land, >=12 from the border; Yoshida-Koriyama
  // is the one documented exception (river projection).
  for (const castle of f.targetCastles) {
    const { x, y } = castle.tile;
    const code = f.terrainRows[y]?.[x];
    if (castle.name === "吉田郡山城") {
      if (code !== "R") issues.push(`吉田郡山城 expected river projection, got ${String(code)}`);
      const s = f.terrainRows[YOSHIDA_KORIYAMA_SUGGESTED_TILE.y]
        ?.[YOSHIDA_KORIYAMA_SUGGESTED_TILE.x];
      if (s === undefined || "SLR".includes(s)) {
        issues.push(`吉田郡山城 suggested tile non-land ${String(s)}`);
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
  if (f.demTiles.length !== 378) issues.push("demTiles != 378 (x886-912, y395-408)");
  if (f.water.bvmapRiverTiles.length !== 15) issues.push("bvmapRiverTiles != 15");
  if (f.water.bvmapLakeTiles.length !== 378) issues.push("bvmapLakeTiles != 378");
  return issues;
}
