// Terrain J (AK map lead, 2027-01-01, MAP-135).
//
// Generates the MAP-133 Suo/Nagato/western-Iwami extension spec:
// terrain I (333x168) embedded verbatim at offset (32, 0), west 32
// and south 16 new tiles classified with the identical GSI DEM +
// experimental_bvmap pipeline and thresholds as terrains B-I
// (tools/generate_terrain_j.py, manifests in data/tile-map-j.v1.json;
// regeneration from cache exact). Census and candidate codes are
// recorded in the data file and pinned by terrain-j.test.ts.
// Four candidates are on land; Kushizaki's projection (14,170) is a
// sea tile (Kanmon strait coast at this tile scale), so the nearest
// land tile west (13,170) forest is recorded as a suggestion for CJ,
// not silently substituted (same handling as Yoshida-Koriyama in
// MAP-131; (14,169) and (14,171) plain are equally near).
// Planning data only: nothing in the runtime imports it, frozen v16 /
// game rules / formal values unchanged, adoption is CJ's call.
import type { TerrainCData } from "./terrain-c";

export type TerrainJData = TerrainCData;

/** Kushizaki projection is sea; suggested tile for CJ. */
export const KUSHIZAKI_SUGGESTED_TILE = { x: 13, y: 170 } as const;

/** Shift a terrain-I tile onto the J grid. */
export function shiftToJ(
  f: TerrainJData,
  t: { x: number; y: number },
): { x: number; y: number } {
  return { x: t.x + f.padWest, y: t.y + f.padNorth };
}

/**
 * Static acceptance checks for terrain J against terrain I.
 * Returns issue strings; empty means all checks pass.
 */
export function validateTerrainJ(f: TerrainJData, e: TerrainCData): string[] {
  const issues: string[] = [];
  if (f.terrainRows.length !== f.rows) issues.push("terrainRows length != rows");
  f.terrainRows.forEach((r, y) => {
    if (r.length !== f.columns) issues.push(`row ${String(y)} width`);
    if (/[^.MFRLS]/.test(r)) issues.push(`row ${String(y)} ungenerated/bad code`);
  });
  if (f.columns !== e.columns + f.padWest + f.padEast) issues.push("columns != I+pads");
  if (f.rows !== e.rows + f.padNorth + f.padSouth) issues.push("rows != I+pads");
  // Terrain I embedded verbatim at the constant offset.
  for (let y = 0; y < e.rows; y++) {
    const slice = f.terrainRows[y + f.padNorth]?.slice(f.padWest, f.padWest + e.columns);
    if (slice !== e.terrainRows[y]) issues.push(`terrain I row ${String(y)} changed`);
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
  // Candidates on land, >=12 from the border; Kushizaki
  // is the one documented exception (sea projection).
  for (const castle of f.targetCastles) {
    const { x, y } = castle.tile;
    const code = f.terrainRows[y]?.[x];
    if (castle.name === "櫛崎城") {
      if (code !== "S") issues.push(`櫛崎城 expected sea projection, got ${String(code)}`);
      const s = f.terrainRows[KUSHIZAKI_SUGGESTED_TILE.y]
        ?.[KUSHIZAKI_SUGGESTED_TILE.x];
      if (s === undefined || "SLR".includes(s)) {
        issues.push(`櫛崎城 suggested tile non-land ${String(s)}`);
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
  if (f.demTiles.length !== 480) issues.push("demTiles != 480 (x883-912, y395-410)");
  if (f.water.bvmapRiverTiles.length !== 15) issues.push("bvmapRiverTiles != 15");
  if (f.water.bvmapLakeTiles.length !== 480) issues.push("bvmapLakeTiles != 480");
  return issues;
}
