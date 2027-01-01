// Terrain K (AK map lead, 2027-01-01, MAP-138).
//
// Generates the MAP-137 northern-Kyushu (Buzen/Chikuzen) extension
// spec: terrain J (365x184) embedded verbatim at offset (32, 0),
// west 32 and south 24 new tiles classified with the identical GSI
// DEM + experimental_bvmap pipeline and thresholds as terrains B-J
// (tools/generate_terrain_k.py, manifests in data/tile-map-k.v1.json;
// regeneration from cache exact). Census and candidate codes are
// recorded in the data file and pinned by terrain-k.test.ts.
// All seven candidates are on land; Moji (45,171) plain sits
// immediately south of the Kushizaki anchor's suggested land tile
// (45,170) across the Kanmon strait, so the pair-or-single node
// decision stays with CJ (MAP-137 note). Planning data only:
// nothing in the runtime imports it, frozen v16 / game rules /
// formal values unchanged, adoption is CJ's call.
import type { TerrainCData } from "./terrain-c";

export type TerrainKData = TerrainCData;

/** Shift a terrain-J tile onto the K grid. */
export function shiftToK(
  f: TerrainKData,
  t: { x: number; y: number },
): { x: number; y: number } {
  return { x: t.x + f.padWest, y: t.y + f.padNorth };
}

/**
 * Static acceptance checks for terrain K against terrain J.
 * Returns issue strings; empty means all checks pass.
 */
export function validateTerrainK(f: TerrainKData, e: TerrainCData): string[] {
  const issues: string[] = [];
  if (f.terrainRows.length !== f.rows) issues.push("terrainRows length != rows");
  f.terrainRows.forEach((r, y) => {
    if (r.length !== f.columns) issues.push(`row ${String(y)} width`);
    if (/[^.MFRLS]/.test(r)) issues.push(`row ${String(y)} ungenerated/bad code`);
  });
  if (f.columns !== e.columns + f.padWest + f.padEast) issues.push("columns != J+pads");
  if (f.rows !== e.rows + f.padNorth + f.padSouth) issues.push("rows != J+pads");
  // Terrain J embedded verbatim at the constant offset.
  for (let y = 0; y < e.rows; y++) {
    const slice = f.terrainRows[y + f.padNorth]?.slice(f.padWest, f.padWest + e.columns);
    if (slice !== e.terrainRows[y]) issues.push(`terrain J row ${String(y)} changed`);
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
  if (f.demTiles.length !== 594) issues.push("demTiles != 594 (x880-912, y395-412)");
  if (f.water.bvmapRiverTiles.length !== 15) issues.push("bvmapRiverTiles != 15");
  if (f.water.bvmapLakeTiles.length !== 594) issues.push("bvmapLakeTiles != 594");
  return issues;
}
