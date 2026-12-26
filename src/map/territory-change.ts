// Territory-change display groundwork for the map (AK map lead, 2026-12-27).
//
// CJ's diplomacy vertical slice (declare war / ceasefire) landed 2026-12-27
// 02:15 and the next step is enemy-castle march, battle and territory
// change. The renderer can already repaint the whole tint layer at once
// (TileMapRenderer.setTerritory), but a castle falling should read on the
// map: the new owner's colour spreading out from the castle, and the
// front line between two clans at war standing out from a peaceful border.
//
// This module is that display groundwork, as pure functions over the
// TerritoryTile DTO CJ supplies:
//   - diffTerritory: which tiles change clan between two tint layers.
//   - territoryTransitionFrame: the tint layer at a progress fraction
//     0..1, revealing changed tiles in order of distance from a focus
//     tile (the fallen castle), so the colour spreads outward. Progress
//     0 is exactly the before layer, 1 is exactly the after layer, and
//     frames are monotonic (a revealed tile never flips back).
//   - territoryBorderEdges / warBorderEdges: unit edges between tiles of
//     different clans, optionally filtered to clan pairs at war, for a
//     front-line highlight. Which pairs are at war is CJ's diplomacy
//     state; this module only takes the pairs as input.
//
// Display geometry only: it decides nothing about who owns what, when a
// castle falls, or what war means. Authoritative ownership and diplomacy
// stay in CJ's game state. Nothing in the runtime imports this yet and
// the frozen v16 build is untouched.
import type { TerritoryTile } from "./tile-map";

export interface TerritoryChange {
  x: number;
  y: number;
  /** Clan in the before layer, or null if the tile was untinted. */
  fromClanId: string | null;
  /** Clan in the after layer, or null if the tile becomes untinted. */
  toClanId: string | null;
}

const key = (x: number, y: number) => `${String(x)},${String(y)}`;

function byTile(tiles: readonly TerritoryTile[]): Map<string, TerritoryTile> {
  const m = new Map<string, TerritoryTile>();
  for (const t of tiles) m.set(key(t.x, t.y), t);
  return m;
}

/** Tiles whose clan differs between two tint layers, sorted by (y, x). */
export function diffTerritory(
  before: readonly TerritoryTile[],
  after: readonly TerritoryTile[],
): TerritoryChange[] {
  const b = byTile(before);
  const a = byTile(after);
  const out: TerritoryChange[] = [];
  for (const k of new Set([...b.keys(), ...a.keys()])) {
    const from = b.get(k)?.clanId ?? null;
    const to = a.get(k)?.clanId ?? null;
    if (from === to) continue;
    const t = a.get(k) ?? b.get(k);
    if (t) out.push({ x: t.x, y: t.y, fromClanId: from, toClanId: to });
  }
  out.sort((p, q) => p.y - q.y || p.x - q.x);
  return out;
}

/**
 * Tint layer at a transition progress fraction. Changed tiles flip from
 * their before clan to their after clan in order of Chebyshev distance
 * from `focus` (typically the fallen castle's tile; default: centroid of
 * the changed tiles), ties broken by (y, x), so the reveal is
 * deterministic and spreads outward. The number flipped is
 * round(progress * changedCount) with progress clamped to 0..1, hence
 * frame(0) = before and frame(1) = after as sets, and a tile flipped at
 * some progress stays flipped at every larger progress. Output is sorted
 * by (y, x) like the prototype layer.
 */
export function territoryTransitionFrame(
  before: readonly TerritoryTile[],
  after: readonly TerritoryTile[],
  progress: number,
  focus?: { x: number; y: number },
): TerritoryTile[] {
  const changes = diffTerritory(before, after);
  const clamped = Math.min(1, Math.max(0, progress));
  const flipCount = Math.round(clamped * changes.length);
  const centre = focus ?? (changes.length
    ? {
        x: changes.reduce((s, c) => s + c.x, 0) / changes.length,
        y: changes.reduce((s, c) => s + c.y, 0) / changes.length,
      }
    : { x: 0, y: 0 });
  const ordered = [...changes].sort((p, q) =>
    Math.max(Math.abs(p.x - centre.x), Math.abs(p.y - centre.y)) -
      Math.max(Math.abs(q.x - centre.x), Math.abs(q.y - centre.y)) ||
    p.y - q.y || p.x - q.x);
  const flipped = new Set(ordered.slice(0, flipCount).map((c) => key(c.x, c.y)));

  const result = byTile(before);
  for (const c of changes) {
    if (!flipped.has(key(c.x, c.y))) continue;
    if (c.toClanId === null) result.delete(key(c.x, c.y));
    else result.set(key(c.x, c.y), { x: c.x, y: c.y, clanId: c.toClanId });
  }
  return [...result.values()].sort((p, q) => p.y - q.y || p.x - q.x);
}

/** Unit edge between two adjacent tiles of different clans. (x, y) is the
 *  west/north tile; dir says which side the neighbour sits on. clanA is
 *  the clan of (x, y), clanB the neighbour's. */
export interface BorderEdge {
  x: number;
  y: number;
  dir: "east" | "south";
  clanA: string;
  clanB: string;
}

/** Every east/south edge separating two different clans, sorted by
 *  (y, x, dir). Edges against untinted tiles are not borders. */
export function territoryBorderEdges(tiles: readonly TerritoryTile[]): BorderEdge[] {
  const m = byTile(tiles);
  const out: BorderEdge[] = [];
  for (const t of tiles) {
    const east = m.get(key(t.x + 1, t.y));
    if (east && east.clanId !== t.clanId)
      out.push({ x: t.x, y: t.y, dir: "east", clanA: t.clanId, clanB: east.clanId });
    const south = m.get(key(t.x, t.y + 1));
    if (south && south.clanId !== t.clanId)
      out.push({ x: t.x, y: t.y, dir: "south", clanA: t.clanId, clanB: south.clanId });
  }
  out.sort((p, q) => p.y - q.y || p.x - q.x || (p.dir < q.dir ? -1 : 1));
  return out;
}

/**
 * Border edges between clan pairs at war, for a front-line highlight.
 * `warPairs` is CJ's diplomacy state as unordered clan-id pairs; pair
 * order and duplicates do not matter, self-pairs are ignored.
 */
export function warBorderEdges(
  tiles: readonly TerritoryTile[],
  warPairs: readonly (readonly [string, string])[],
): BorderEdge[] {
  const war = new Set<string>();
  for (const [a, b] of warPairs) {
    if (a === b) continue;
    war.add(a < b ? `${a}|${b}` : `${b}|${a}`);
  }
  return territoryBorderEdges(tiles).filter((e) =>
    war.has(e.clanA < e.clanB ? `${e.clanA}|${e.clanB}` : `${e.clanB}|${e.clanA}`));
}
