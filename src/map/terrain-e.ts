// Terrain E (AK map lead, 2026-12-30, MAP-119).
//
// Generates the MAP-118 Kinki extension spec: terrain D (189x152)
// embedded verbatim at offset (16, 0), west 16 / south 16 new tiles
// classified with the identical GSI DEM + experimental_bvmap
// pipeline and thresholds as terrains B/C/D
// (tools/generate_terrain_e.py, manifests in data/tile-map-e.v1.json;
// regeneration from cache exact). The new strips are mostly sea
// (Osaka Bay / Kii Channel west, Pacific south: 4,162 of 5,712),
// with the Kii peninsula landmass in the south-west. All six Kinki
// candidates project inside the embedded terrain-D area, so their
// codes are inherited from D: five on land, Shoryuji's straight
// projection (22,129) is a river tile (Katsura river), so the
// nearest land tile (21,129) forest is recorded as a suggestion
// for CJ, not silently substituted (same handling as Naegi in
// MAP-116). Planning data only: nothing in the runtime imports it,
// frozen v16 / game rules / formal values unchanged, adoption is
// CJ's call.
import type { TerrainCData } from "./terrain-c";

export type TerrainEData = TerrainCData;

/** Shoryuji projection tile is river; suggested placement for CJ. */
export const SHORYUJI_SUGGESTED_TILE = { x: 21, y: 129 } as const;

/** Shift a terrain-D tile onto the E grid. */
export function shiftToE(
  e: TerrainEData,
  t: { x: number; y: number },
): { x: number; y: number } {
  return { x: t.x + e.padWest, y: t.y + e.padNorth };
}

/**
 * Static acceptance checks for terrain E against terrain D.
 * Returns issue strings; empty means all checks pass.
 */
export function validateTerrainE(e: TerrainEData, d: TerrainCData): string[] {
  const issues: string[] = [];
  if (e.terrainRows.length !== e.rows) issues.push("terrainRows length != rows");
  e.terrainRows.forEach((r, y) => {
    if (r.length !== e.columns) issues.push(`row ${String(y)} width`);
    if (/[^.MFRLS]/.test(r)) issues.push(`row ${String(y)} ungenerated/bad code`);
  });
  if (e.columns !== d.columns + e.padWest + e.padEast) issues.push("columns != D+pads");
  if (e.rows !== d.rows + e.padNorth + e.padSouth) issues.push("rows != D+pads");
  // Terrain D embedded verbatim at the constant offset.
  for (let y = 0; y < d.rows; y++) {
    const slice = e.terrainRows[y + e.padNorth]?.slice(e.padWest, e.padWest + d.columns);
    if (slice !== d.terrainRows[y]) issues.push(`terrain D row ${String(y)} changed`);
  }
  // Padding census matches the rows.
  const census: Record<string, number> = {};
  for (let y = 0; y < e.rows; y++) {
    for (let x = 0; x < e.columns; x++) {
      const inD = x >= e.padWest && x < e.padWest + d.columns
        && y >= e.padNorth && y < e.padNorth + d.rows;
      if (!inD) {
        const code = e.terrainRows[y]?.[x] ?? "?";
        census[code] = (census[code] ?? 0) + 1;
      }
    }
  }
  for (const code of Object.keys(e.paddingCounts)) {
    if (census[code] !== e.paddingCounts[code]) {
      issues.push(`paddingCounts ${code}: ${String(census[code])} != ${String(e.paddingCounts[code])}`);
    }
  }
  // Candidates on land, >=12 from the border; Shoryuji is the one
  // documented exception (river projection, suggested tile is land).
  for (const castle of e.targetCastles) {
    const { x, y } = castle.tile;
    const code = e.terrainRows[y]?.[x];
    if (castle.name === "勝龍寺城") {
      if (code !== "R") issues.push(`勝龍寺城 expected river projection, got ${String(code)}`);
      const s = e.terrainRows[SHORYUJI_SUGGESTED_TILE.y]?.[SHORYUJI_SUGGESTED_TILE.x];
      if (s === undefined || "SLR".includes(s)) {
        issues.push(`勝龍寺城 suggested tile non-land ${String(s)}`);
      }
    } else if (code === undefined || "SLR".includes(code)) {
      issues.push(`${castle.name} on non-land tile ${String(code)}`);
    }
    if (e.candidateTileCodes[castle.name] !== code) {
      issues.push(`${castle.name} candidateTileCodes mismatch`);
    }
    const edge = Math.min(x, y, e.columns - 1 - x, e.rows - 1 - y);
    if (edge < 12) issues.push(`${castle.name} edge distance ${String(edge)} < 12`);
  }
  // Source manifests cover the full fetch ranges.
  if (e.demTiles.length !== 238) issues.push("demTiles != 238 (x896-912, y395-408)");
  if (e.water.bvmapRiverTiles.length !== 9) issues.push("bvmapRiverTiles != 9");
  if (e.water.bvmapLakeTiles.length !== 238) issues.push("bvmapLakeTiles != 238");
  return issues;
}
