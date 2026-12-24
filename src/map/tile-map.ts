// AK map module — independent from game rules/state. CJ integrates via DTO.
export type TerrainCode = "." | "M" | "F" | "R" | "L" | "S";
export type CastleStage = 1 | 2 | 3 | 4 | 5;
export interface ClanView { id: string; name: string; color: string; identificationSymbol: string; capitalCastleId: string }
export interface CastleView {
  id: string; name: string; region: string;
  position: { x: number; y: number };
  tile?: { x: number; y: number }; lat?: number; lon?: number;
  initialOwnerClanId: string; castleStage: CastleStage;
}
export interface RouteView { id: string; fromCastleId: string; toCastleId: string }
export interface TileMapData {
  schemaVersion: 1 | 2; status: string; logicalWidth: number; logicalHeight: number;
  tileSize: number; columns: number; rows: number; terrainRows: string[];
  roadTiles: [number, number][]; clans: ClanView[]; castles: CastleView[]; routes: RouteView[];
}
const inBounds = (d: TileMapData, x: number, y: number) =>
  Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < d.columns && y < d.rows;

export function validateTileMap(d: TileMapData): string[] {
  const e: string[] = [];
  if (d.columns * d.tileSize !== d.logicalWidth) e.push("columns*tileSize != logicalWidth");
  if (d.rows * d.tileSize !== d.logicalHeight) e.push("rows*tileSize != logicalHeight");
  if (d.terrainRows.length !== d.rows) e.push("terrainRows length != rows");
  d.terrainRows.forEach((r, y) => { if (r.length !== d.columns) e.push(`row ${String(y)} width`); if (/[^.MFRLS]/.test(r)) e.push(`row ${String(y)} bad code`); });
  const ids = new Set<string>();
  for (const c of [...d.clans, ...d.castles, ...d.routes]) { if (ids.has(c.id)) e.push(`dup ${c.id}`); ids.add(c.id); }
  const clanIds = new Set(d.clans.map(c => c.id)), castleIds = new Set(d.castles.map(c => c.id));
  for (const clan of d.clans) if (!castleIds.has(clan.capitalCastleId)) e.push(`${clan.id} capital ref`);
  const castleTile = new Map<string, [number, number]>();
  for (const c of d.castles) {
    if (!clanIds.has(c.initialOwnerClanId)) e.push(`${c.id} owner`);
    if (c.castleStage < 1 || c.castleStage > 5) e.push(`${c.id} stage`);
    if (c.position.x < 0 || c.position.y < 0 || c.position.x >= d.logicalWidth || c.position.y >= d.logicalHeight)
      e.push(`${c.id} position OOB`);
    const tx = c.tile?.x ?? Math.floor(c.position.x / d.tileSize);
    const ty = c.tile?.y ?? Math.floor(c.position.y / d.tileSize);
    if (!inBounds(d, tx, ty)) { e.push(`${c.id} tile OOB`); continue; }
    castleTile.set(c.id, [tx, ty]);
    const t = d.terrainRows[ty]?.[tx];
    if (t === "S" || t === "L" || t === "R") e.push(`${c.id} on water`);
  }
  for (const r of d.routes) {
    if (!castleIds.has(r.fromCastleId) || !castleIds.has(r.toCastleId)) e.push(`${r.id} ref`);
    if (r.fromCastleId === r.toCastleId) e.push(`${r.id} self route`);
  }
  // Roads: bounds, duplicates, water (river crossings allowed as bridges; sea/lake are not).
  const road = new Set<string>();
  for (const [x, y] of d.roadTiles) {
    if (!inBounds(d, x, y)) { e.push(`roadTile OOB ${String(x)},${String(y)}`); continue; }
    const key = `${String(x)},${String(y)}`;
    if (road.has(key)) e.push(`roadTile dup ${key}`);
    road.add(key);
    const t = d.terrainRows[y]?.[x];
    if (t === "S" || t === "L") e.push(`roadTile on ${t} ${key}`);
  }
  // Connectivity: every route's endpoints must connect through roadTiles (8-dir, matching A* diagonals).
  const reachableFrom = (start: [number, number]): Set<string> => {
    const seen = new Set([start.join(",")]); const queue = [start];
    while (queue.length) {
      const cur = queue.pop(); if (!cur) break; const [x, y] = cur;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const key = `${String(x + dx)},${String(y + dy)}`;
        if (road.has(key) && !seen.has(key)) { seen.add(key); queue.push([x + dx, y + dy]); }
      }
    }
    return seen;
  };
  for (const r of d.routes) {
    const a = castleTile.get(r.fromCastleId), b = castleTile.get(r.toCastleId);
    if (!a || !b) continue;
    if (!road.has(a.join(","))) e.push(`${r.id} start castle not on road`);
    if (!road.has(b.join(","))) e.push(`${r.id} end castle not on road`);
    if (road.has(a.join(",")) && !reachableFrom(a).has(b.join(","))) e.push(`${r.id} road disconnected`);
  }
  return e;
}
/** Territory tint is a VIEW DTO supplied by CJ (authoritative ownership stays in game state).
 *  computeTerritoryPrototype below is a visual prototype only — nearest castle by terrain-cost
 *  Dijkstra (sea/lake impassable) — and must not be treated as game territory rules. */
export interface TerritoryTile { x: number; y: number; clanId: string }
const TERRITORY_COST: Record<TerrainCode, number> = { ".": 1, F: 1.6, M: 3, R: 2.5, L: Infinity, S: Infinity };

export function computeTerritoryPrototype(
  d: TileMapData, owners: ReadonlyMap<string, string> = new Map(), maxCost = Infinity,
): TerritoryTile[] {
  const dist = new Float64Array(d.columns * d.rows).fill(Infinity);
  const owner = new Array<string | undefined>(d.columns * d.rows);
  // Simple binary heap of [cost, index]; grid is ~11k tiles so this stays trivial.
  const heap: [number, number][] = [];
  const push = (c: number, i: number) => { heap.push([c, i]); let k = heap.length - 1;
    while (k > 0) { const p = (k - 1) >> 1; const hp = heap[p], hk = heap[k];
      if (!hp || !hk || hp[0] <= hk[0]) break;
      heap[p] = hk; heap[k] = hp; k = p; } };
  const pop = (): [number, number] | undefined => { const top = heap[0], last = heap.pop();
    if (heap.length && last) { heap[0] = last; let k = 0;
      for (;;) { const l = 2 * k + 1, r = l + 1; let m = k;
        const hm = heap[m]; if (!hm) break;
        if (l < heap.length && (heap[l]?.[0] ?? Infinity) < hm[0]) m = l;
        if (r < heap.length && (heap[r]?.[0] ?? Infinity) < (heap[m]?.[0] ?? Infinity)) m = r;
        if (m === k) break; const a = heap[m], b = heap[k];
        if (!a || !b) break; heap[m] = b; heap[k] = a; k = m; } }
    return top; };
  for (const c of d.castles) {
    const tx = c.tile?.x ?? Math.floor(c.position.x / d.tileSize);
    const ty = c.tile?.y ?? Math.floor(c.position.y / d.tileSize);
    if (!inBounds(d, tx, ty)) continue;
    const i = ty * d.columns + tx;
    dist[i] = 0; owner[i] = owners.get(c.id) ?? c.initialOwnerClanId; push(0, i);
  }
  for (let cur = pop(); cur; cur = pop()) {
    const [cost, i] = cur;
    if (cost > (dist[i] ?? Infinity) || cost > maxCost) continue;
    const x = i % d.columns, y = Math.floor(i / d.columns);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(d, nx, ny)) continue;
      const step = TERRITORY_COST[(d.terrainRows[ny]?.[nx] ?? "S") as TerrainCode];
      if (!isFinite(step)) continue;
      const ni = ny * d.columns + nx, nc = cost + step;
      if (nc < (dist[ni] ?? Infinity) && nc <= maxCost) { dist[ni] = nc; owner[ni] = owner[i]; push(nc, ni); }
    }
  }
  const out: TerritoryTile[] = [];
  for (let y = 0; y < d.rows; y++) for (let x = 0; x < d.columns; x++) {
    const clanId = owner[y * d.columns + x];
    if (clanId) out.push({ x, y, clanId });
  }
  return out;
}

export function validateTerritory(d: TileMapData, tiles: TerritoryTile[]): string[] {
  const e: string[] = [], clanIds = new Set(d.clans.map(c => c.id)), seen = new Set<string>();
  for (const t of tiles) {
    if (!inBounds(d, t.x, t.y)) { e.push(`territory OOB ${String(t.x)},${String(t.y)}`); continue; }
    if (!clanIds.has(t.clanId)) e.push(`territory clan ${t.clanId}`);
    const key = `${String(t.x)},${String(t.y)}`;
    if (seen.has(key)) e.push(`territory dup ${key}`);
    seen.add(key);
    const code = d.terrainRows[t.y]?.[t.x];
    if (code === "S" || code === "L") e.push(`territory on ${code} ${key}`);
  }
  return e;
}

/** v1 preview palette (tools/generate_v1.py COLORS), shared so Phaser and preview match. */
export const TERRAIN_COLORS: Record<TerrainCode, number> = {
  ".": 0x7ed321, M: 0x6b7024, F: 0x4a8c28, R: 0x40a4e0, L: 0x40a4e0, S: 0x2696d6,
};
export const ROAD_COLOR = 0xf0d682;

/** LOD bands by camera zoom (pure; renderer re-exports for CJ integration). */
export type LodLevel = "wide" | "mid" | "close";
export const lodForZoom = (zoom: number): LodLevel => (zoom < 0.45 ? "wide" : zoom <= 0.9 ? "mid" : "close");
/** Territory emphasis by LOD: wide = clan areas are the main read (stronger fill/border),
 *  close = terrain/castle detail leads (faint fill so decor is not buried). */
export const territoryStyleForLod = (lod: LodLevel): { fillAlpha: number; borderAlpha: number; borderWidth: number } =>
  lod === "wide" ? { fillAlpha: 0.24, borderAlpha: 0.95, borderWidth: 3 }
  : lod === "mid" ? { fillAlpha: 0.18, borderAlpha: 0.8, borderWidth: 2 }
  : { fillAlpha: 0.10, borderAlpha: 0.55, borderWidth: 2 };

/** Castle-town decor for close LOD only (v7). Purely visual: house count follows the
 *  castle stage DTO so a developed castle reads as a bigger town, but this is NOT a
 *  population/economy rule — CJ's game state stays authoritative. Houses sit on plain/
 *  forest tiles within Chebyshev radius 2 of their castle, never on roads, water,
 *  mountains, or another castle's tile, and never overlap another castle's houses. */
export interface TownHouse { x: number; y: number; castleId: string; variant: 0 | 1 | 2 }
export const townHouseCountForStage = (stage: CastleStage): number => 2 + stage * 2; // 4..12

export function computeTownDecor(
  d: TileMapData, stages: ReadonlyMap<string, CastleStage> = new Map(),
): TownHouse[] {
  const road = new Set(d.roadTiles.map(([x, y]) => `${String(x)},${String(y)}`));
  const castleTiles = new Set(d.castles.map(c => {
    const tx = c.tile?.x ?? Math.floor(c.position.x / d.tileSize);
    const ty = c.tile?.y ?? Math.floor(c.position.y / d.tileSize);
    return `${String(tx)},${String(ty)}`;
  }));
  const claimed = new Set<string>();
  const out: TownHouse[] = [];
  for (const c of d.castles) {
    const cx = c.tile?.x ?? Math.floor(c.position.x / d.tileSize);
    const cy = c.tile?.y ?? Math.floor(c.position.y / d.tileSize);
    const want = townHouseCountForStage(stages.get(c.id) ?? c.castleStage);
    const candidates: { x: number; y: number; score: number }[] = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (!dx && !dy) continue;
      const x = cx + dx, y = cy + dy;
      if (!inBounds(d, x, y)) continue;
      const code = d.terrainRows[y]?.[x];
      if (code !== "." && code !== "F") continue; // no houses on mountain/river/lake/sea
      const key = `${String(x)},${String(y)}`;
      if (road.has(key) || castleTiles.has(key) || claimed.has(key)) continue;
      // Prefer plain over forest, nearer over farther; hash breaks ties deterministically
      // so the layout is stable across redraws and machines (no Math.random).
      const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
      candidates.push({ x, y, score: (code === "F" ? 100 : 0) + Math.max(Math.abs(dx), Math.abs(dy)) * 10 + (hash % 7) });
    }
    candidates.sort((a, b) => a.score - b.score || a.y - b.y || a.x - b.x);
    for (const t of candidates.slice(0, want)) {
      claimed.add(`${String(t.x)},${String(t.y)}`);
      out.push({ x: t.x, y: t.y, castleId: c.id,
        variant: (((t.x * 31 + t.y * 17) % 3) + 3) % 3 as 0 | 1 | 2 });
    }
  }
  return out;
}

/** Historical-road annotation (v8): display/research metadata ONLY. The 13 game routes
 *  and their A* roadTiles are unchanged; Edo-period highways postdate the Sengoku
 *  setting, so these name the later corridor that roughly follows the same terrain
 *  passage, not a claim the Sengoku road ran on that exact line. CJ decides whether
 *  any label is shown in-game. */
export type RouteHistoryConfidence = "high" | "medium" | "low";
export interface RouteHistoryNote {
  routeId: string; corridor: string; confidence: RouteHistoryConfidence; note: string;
}
export function validateRouteHistory(d: TileMapData, notes: RouteHistoryNote[]): string[] {
  const e: string[] = [], routeIds = new Set(d.routes.map(r => r.id)), seen = new Set<string>();
  for (const n of notes) {
    if (!routeIds.has(n.routeId)) e.push(`routeHistory unknown ${n.routeId}`);
    if (seen.has(n.routeId)) e.push(`routeHistory dup ${n.routeId}`);
    seen.add(n.routeId);
    if (!["high", "medium", "low"].includes(n.confidence)) e.push(`routeHistory confidence ${n.routeId}`);
    if (!n.corridor.trim() || !n.note.trim()) e.push(`routeHistory empty ${n.routeId}`);
  }
  for (const id of routeIds) if (!seen.has(id)) e.push(`routeHistory missing ${id}`);
  return e;
}

/** Japan-wide overview (v9, widest zoom): coastline-only land/sea grid from Natural
 *  Earth (public domain), with the detail map's projection bounds and castle markers.
 *  This is a navigation/overview layer only — no nationwide castles, clans, roads or
 *  territory are defined here; expanding game scope beyond the 10 castles is a CJ/user
 *  decision. Tap on the overview should zoom into the detail bounds (caller camera). */
export interface OverviewProjection { type: "equirectangular"; lon0: number; lon1: number; lat0: number; lat1: number }
export interface OverviewCastleMarker {
  castleId: string; name: string; lat: number; lon: number; clanId: string; isCapital: boolean;
}
export interface JapanOverviewData {
  schemaVersion: 1; status: string; columns: number; rows: number;
  projection: OverviewProjection; terrainRows: string[]; // "G" land / "S" sea
  detailBounds: OverviewProjection; castleMarkers: OverviewCastleMarker[];
}
/** Lon/lat -> overview tile coords (fractional; floor for tile, scale for pixels). */
export function projectToOverview(o: JapanOverviewData, lon: number, lat: number): { x: number; y: number } {
  const p = o.projection;
  return { x: (lon - p.lon0) / (p.lon1 - p.lon0) * o.columns,
           y: (p.lat1 - lat) / (p.lat1 - p.lat0) * o.rows };
}
/** Overview tile coords -> lon/lat (inverse of projectToOverview). */
export function unprojectOverview(o: JapanOverviewData, x: number, y: number): { lon: number; lat: number } {
  const p = o.projection;
  return { lon: p.lon0 + x / o.columns * (p.lon1 - p.lon0),
           lat: p.lat1 - y / o.rows * (p.lat1 - p.lat0) };
}
/** Detail-map bounds as an overview-tile rectangle (for the highlight frame / zoom target). */
export function detailRectInOverview(o: JapanOverviewData): { x0: number; y0: number; x1: number; y1: number } {
  const nw = projectToOverview(o, o.detailBounds.lon0, o.detailBounds.lat1);
  const se = projectToOverview(o, o.detailBounds.lon1, o.detailBounds.lat0);
  return { x0: nw.x, y0: nw.y, x1: se.x, y1: se.y };
}
export function validateJapanOverview(o: JapanOverviewData, detail?: TileMapData): string[] {
  const e: string[] = [];
  if (o.terrainRows.length !== o.rows) e.push("overview rows length");
  o.terrainRows.forEach((r, y) => {
    if (r.length !== o.columns) e.push(`overview row ${String(y)} width`);
    if (/[^GS]/.test(r)) e.push(`overview row ${String(y)} bad code`);
  });
  const p = o.projection;
  if (!(p.lon0 < p.lon1 && p.lat0 < p.lat1)) e.push("overview projection order");
  const d = o.detailBounds;
  if (d.lon0 < p.lon0 || d.lon1 > p.lon1 || d.lat0 < p.lat0 || d.lat1 > p.lat1)
    e.push("detail bounds outside overview");
  const seen = new Set<string>();
  for (const m of o.castleMarkers) {
    if (seen.has(m.castleId)) e.push(`overview marker dup ${m.castleId}`);
    seen.add(m.castleId);
    const t = projectToOverview(o, m.lon, m.lat);
    if (t.x < 0 || t.y < 0 || t.x >= o.columns || t.y >= o.rows) e.push(`overview marker OOB ${m.castleId}`);
    else { // coarse overview tiles (~0.125deg): a coastal castle's tile centre can be
      // sea (e.g. Odawara), so require land within Chebyshev radius 1, not the exact tile.
      const tx = Math.floor(t.x), ty = Math.floor(t.y);
      let nearLand = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
        if (o.terrainRows[ty + dy]?.[tx + dx] === "G") nearLand = true;
      if (!nearLand) e.push(`overview marker not near land ${m.castleId}`);
    }
    if (m.lon < d.lon0 || m.lon > d.lon1 || m.lat < d.lat0 || m.lat > d.lat1)
      e.push(`overview marker outside detail ${m.castleId}`);
  }
  if (detail) {
    const castleIds = new Set(detail.castles.map(c => c.id));
    const clanIds = new Set(detail.clans.map(c => c.id));
    for (const m of o.castleMarkers) {
      if (!castleIds.has(m.castleId)) e.push(`overview marker unknown castle ${m.castleId}`);
      if (!clanIds.has(m.clanId)) e.push(`overview marker unknown clan ${m.clanId}`);
    }
    if (seen.size !== castleIds.size) e.push("overview markers do not cover detail castles");
  }
  return e;
}

/** Post-town (shukuba) decor for mid/close LOD (v10). Purely visual: small inns
 *  beside the road band so long routes read as travelled corridors at mid zoom,
 *  where castle-town houses (close only) are hidden. NOT a population/economy/
 *  supply rule and NOT a claim these are historical post stations — placement is
 *  a deterministic spacing prototype; CJ decides naming/effects, if any.
 *  Rules: plain/forest tile 4-adjacent to a road tile, never on road/castle/
 *  water/mountain, Chebyshev >=4 from every castle (clear of castle-town radius
 *  2), and >= spacing (default 7) from every other post town. Hash-ordered
 *  greedy selection keeps the layout stable across redraws/machines. */
export interface PostTown { x: number; y: number; variant: 0 | 1 | 2 }
export const POST_TOWN_SPACING = 7;
export function computePostTownDecor(d: TileMapData, spacing = POST_TOWN_SPACING): PostTown[] {
  const road = new Set(d.roadTiles.map(([x, y]) => `${String(x)},${String(y)}`));
  const castles = d.castles.map(c => ({
    x: c.tile?.x ?? Math.floor(c.position.x / d.tileSize),
    y: c.tile?.y ?? Math.floor(c.position.y / d.tileSize),
  }));
  const seen = new Set<string>();
  const candidates: { x: number; y: number; hash: number }[] = [];
  for (const [rx, ry] of d.roadTiles)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const x = rx + dx, y = ry + dy, key = `${String(x)},${String(y)}`;
      if (seen.has(key) || road.has(key) || !inBounds(d, x, y)) continue;
      seen.add(key);
      const code = d.terrainRows[y]?.[x];
      if (code !== "." && code !== "F") continue;
      if (castles.some(c => Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) < 4)) continue;
      candidates.push({ x, y, hash: ((x * 73856093) ^ (y * 19349663)) >>> 0 });
    }
  candidates.sort((a, b) => a.hash - b.hash || a.y - b.y || a.x - b.x);
  const out: PostTown[] = [];
  for (const c of candidates)
    if (out.every(p => Math.max(Math.abs(c.x - p.x), Math.abs(c.y - p.y)) >= spacing))
      out.push({ x: c.x, y: c.y, variant: (((c.x * 31 + c.y * 17) % 3) + 3) % 3 as 0 | 1 | 2 });
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}

/** Nearest-castle tap resolution. At wide zoom the >=48px hit squares of close
 *  castles overlap (Kaizu/Katsurao are 82 logical px apart), so "the container
 *  that got pointerup" is not the castle the player tapped. Pick the castle
 *  whose logical position is nearest the tap world point among those whose
 *  square hit area (half-extent `halfExtent`) contains it; ties break by
 *  castle id so the result is deterministic. Returns undefined outside all. */
export function pickCastleAt(
  castles: readonly CastleView[], worldX: number, worldY: number, halfExtent: number,
): string | undefined {
  let best: { id: string; dist: number } | undefined;
  for (const c of castles) {
    const dx = worldX - c.position.x, dy = worldY - c.position.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > halfExtent) continue;
    const dist = Math.hypot(dx, dy);
    if (!best || dist < best.dist || (dist === best.dist && c.id < best.id)) best = { id: c.id, dist };
  }
  return best?.id;
}

/** Label side that keeps close neighbours' name labels apart at wide zoom:
 *  if the nearest other castle is within 220 logical px, put this label on
 *  the opposite vertical side from it; otherwise below the marker. */
export function castleLabelSide(castles: readonly CastleView[], castleId: string): "above" | "below" {
  const self = castles.find(c => c.id === castleId);
  if (!self) return "below";
  let nearest: CastleView | undefined, nearestDist = Infinity;
  for (const c of castles) {
    if (c.id === castleId) continue;
    const dist = Math.hypot(c.position.x - self.position.x, c.position.y - self.position.y);
    if (dist < nearestDist) { nearestDist = dist; nearest = c; }
  }
  if (nearest && nearestDist < 220 && nearest.position.y > self.position.y) return "above";
  return "below";
}

/** Selection ring: drawn at SELECTION_RING_RADIUS logical px inside the
 *  (possibly counter-scaled) castle marker. Scale it so the on-screen ring
 *  stays ~34px radius at any zoom/markerScale: visible when zoomed out,
 *  not covering the castle art or a close neighbour when zoomed in. */
export const SELECTION_RING_RADIUS = 44;
export const SELECTION_RING_SCREEN_RADIUS = 34;
export function selectionRingScale(zoom: number, markerScale: number): number {
  const denom = SELECTION_RING_RADIUS * Math.max(markerScale, 0.05) * Math.max(zoom, 0.05);
  return Math.min(2, Math.max(0.35, SELECTION_RING_SCREEN_RADIUS / denom));
}

/** Tap de-duplication for overlapping castle hit squares: one pointerup may
 *  be delivered by several containers, so only the first resolves. A new
 *  pointerdown ALWAYS re-arms — even when the browser reuses the same
 *  pointer id (mouse), otherwise the second tap (e.g. Kaizu -> Katsurao at
 *  wide zoom) is silently dropped. CJ reproduced that bug in real Chromium
 *  2026-12-23; this guard is the regression-tested fix. */
export class TapGuard {
  private handledPointerId: number | undefined;
  onPointerDown(): void { this.handledPointerId = undefined; }
  /** True exactly once per pointerdown, for the first pointerup of that id. */
  tryResolve(pointerId: number): boolean {
    if (this.handledPointerId === pointerId) return false;
    this.handledPointerId = pointerId;
    return true;
  }
}

/** Canvas-only tap capture. Phaser listens at window level, so pointer
 *  events on HTML overlay controls (legend toggle, zoom buttons) are also
 *  delivered to castle hit squares underneath them. CJ reproduced
 *  2026-12-24 07:15: after rotation, opening the legend changed the
 *  selection Kaizu -> Kasugayama because the HTML click's pointerup
 *  resolved as a castle tap. A tap counts only when BOTH down and up
 *  landed on the canvas; the caller clears the capture on every release
 *  so a stale down can never pair with a later HTML pointerup. */
export interface TapDown { pointerId: number; x: number; y: number }
export function captureTapDown(
  pointerId: number, x: number, y: number, onCanvas: boolean,
): TapDown | undefined {
  return onCanvas ? { pointerId, x, y } : undefined;
}
export function releaseTap(
  down: TapDown | undefined, pointerId: number, x: number, y: number,
  onCanvas: boolean, slopPx: number,
): boolean {
  if (!down || !onCanvas || down.pointerId !== pointerId) return false;
  return Math.hypot(x - down.x, y - down.y) <= slopPx;
}

/** Scene-level tap tracking for castle selection. CJ's 2026-12-25 07:15
 *  diagnostics proved the failure at 568x320 fit zoom is Phaser object-level
 *  hit delivery: scene pointerdown/up arrive with correct coordinates, but
 *  the castle container's own down/up never fire for the second touch tap
 *  (Kaizu -> Katsurao), while mouse works. Selection therefore resolves from
 *  scene-level events + pickCastleAt instead of container hit squares.
 *  Rules: canvas-only down/up (HTML overlays excluded), movement within
 *  slop, and any multi-touch (pinch) cancels the tap until all pointers
 *  lift, so a pinch release can never select a castle. Consecutive taps
 *  with a reused pointer id each resolve (no stale pairing). */
export class TapTracker {
  private down: TapDown | undefined;
  private active = new Set<number>();
  private multiTouch = false;
  pointerDown(pointerId: number, x: number, y: number, onCanvas: boolean): void {
    this.active.add(pointerId);
    if (this.active.size > 1) { this.multiTouch = true; this.down = undefined; return; }
    this.down = captureTapDown(pointerId, x, y, onCanvas);
  }
  /** True when this release completes a valid single-pointer canvas tap. */
  pointerUp(pointerId: number, x: number, y: number, onCanvas: boolean, slopPx: number): boolean {
    const wasMultiTouch = this.multiTouch;
    this.active.delete(pointerId);
    if (this.active.size === 0) this.multiTouch = false;
    const down = this.down;
    this.down = undefined; // clear on every release: no stale pairing
    if (wasMultiTouch) return false;
    return releaseTap(down, pointerId, x, y, onCanvas, slopPx);
  }
  reset(): void { this.down = undefined; this.active.clear(); this.multiTouch = false; }
}

/** Legend entries for the standalone demo / CJ integration. Colours come from
 *  TERRAIN_COLORS / ROAD_COLOR / clan DTO so the legend can never drift from
 *  what the renderer actually draws. River and lake share one swatch (same
 *  colour), matching CJ's integrated 6-swatch legend. Clan entries carry the
 *  identification symbol because colour alone must not identify a clan. */
export interface LegendEntry { label: string; colorCss: string; note?: string }
const cssColor = (n: number): string => `#${n.toString(16).padStart(6, "0")}`;
export function terrainLegendEntries(): LegendEntry[] {
  return [
    { label: "平地", colorCss: cssColor(TERRAIN_COLORS["."]) },
    { label: "山地", colorCss: cssColor(TERRAIN_COLORS.M) },
    { label: "森林", colorCss: cssColor(TERRAIN_COLORS.F) },
    { label: "河川／湖", colorCss: cssColor(TERRAIN_COLORS.R) },
    { label: "海", colorCss: cssColor(TERRAIN_COLORS.S) },
    { label: "街道", colorCss: cssColor(ROAD_COLOR) },
  ];
}
export function clanLegendEntries(d: TileMapData): LegendEntry[] {
  return d.clans.map(c => ({ label: c.name, colorCss: c.color, note: c.identificationSymbol }));
}
