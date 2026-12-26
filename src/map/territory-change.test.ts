import { describe, expect, it } from "vitest";

import tileMapJson from "./data/tile-map.v3.json";
import {
  diffTerritory,
  territoryBorderEdges,
  territoryTransitionFrame,
  warBorderEdges,
} from "./territory-change";
import { computeTerritoryPrototype, type TerritoryTile, type TileMapData } from "./tile-map";

const data = tileMapJson as unknown as TileMapData;
const key = (t: { x: number; y: number }) => `${String(t.x)},${String(t.y)}`;
const asMap = (tiles: readonly TerritoryTile[]) =>
  new Map(tiles.map((t) => [key(t), t.clanId]));

// Synthetic ownership flip: Minowa (kokujin) falls to Hojo. Display test
// only — no claim this is a game scenario.
const before = computeTerritoryPrototype(data);
const after = computeTerritoryPrototype(
  data,
  new Map([["castle_minowa", "clan_hojo"]]),
);
const minowaTile = data.castles.find((c) => c.id === "castle_minowa")?.tile ?? { x: -1, y: -1 };

describe("diffTerritory", () => {
  it("reports exactly the tiles that change clan when a castle flips", () => {
    const changes = diffTerritory(before, after);
    expect(changes.length).toBeGreaterThan(0);
    const b = asMap(before);
    const a = asMap(after);
    for (const c of changes) {
      expect(b.get(key(c)) ?? null).toBe(c.fromClanId);
      expect(a.get(key(c)) ?? null).toBe(c.toClanId);
      expect(c.fromClanId).not.toBe(c.toClanId);
    }
    // No changed tile is missing from the diff.
    let differing = 0;
    for (const k of new Set([...b.keys(), ...a.keys()]))
      if (b.get(k) !== a.get(k)) differing++;
    expect(changes).toHaveLength(differing);
    // The fallen castle's own tile flips kokujin -> hojo.
    const castleChange = changes.find(
      (c) => c.x === minowaTile.x && c.y === minowaTile.y,
    );
    expect(castleChange?.fromClanId).toBe("clan_kokujin");
    expect(castleChange?.toClanId).toBe("clan_hojo");
  });

  it("is empty for identical layers and handles untinted tiles", () => {
    expect(diffTerritory(before, before)).toEqual([]);
    const small: TerritoryTile[] = [{ x: 0, y: 0, clanId: "clan_hojo" }];
    expect(diffTerritory([], small)).toEqual([
      { x: 0, y: 0, fromClanId: null, toClanId: "clan_hojo" },
    ]);
    expect(diffTerritory(small, [])).toEqual([
      { x: 0, y: 0, fromClanId: "clan_hojo", toClanId: null },
    ]);
  });
});

describe("territoryTransitionFrame", () => {
  it("starts at before, ends at after, and clamps progress", () => {
    expect(asMap(territoryTransitionFrame(before, after, 0, minowaTile)))
      .toEqual(asMap(before));
    expect(asMap(territoryTransitionFrame(before, after, 1, minowaTile)))
      .toEqual(asMap(after));
    expect(asMap(territoryTransitionFrame(before, after, -1, minowaTile)))
      .toEqual(asMap(before));
    expect(asMap(territoryTransitionFrame(before, after, 2, minowaTile)))
      .toEqual(asMap(after));
  });

  it("flips monotonically and spreads outward from the fallen castle", () => {
    const changes = diffTerritory(before, after);
    const focus = minowaTile;
    let prevFlipped = new Set<string>();
    for (const p of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      const frame = asMap(territoryTransitionFrame(before, after, p, focus));
      const flipped = new Set(
        changes.filter((c) => frame.get(key(c)) === c.toClanId).map(key),
      );
      expect(flipped.size).toBe(Math.round(p * changes.length));
      for (const k of prevFlipped) expect(flipped.has(k), k).toBe(true);
      prevFlipped = flipped;
    }
    // The castle tile itself flips in the earliest frames (distance 0).
    const early = asMap(territoryTransitionFrame(before, after, 0.05, focus));
    expect(early.get(key(focus))).toBe("clan_hojo");
    // Deterministic: same inputs, same frame.
    expect(territoryTransitionFrame(before, after, 0.5, focus))
      .toEqual(territoryTransitionFrame(before, after, 0.5, focus));
    // No focus: centroid fallback still spans before -> after.
    expect(asMap(territoryTransitionFrame(before, after, 1))).toEqual(asMap(after));
  });
});

describe("territoryBorderEdges / warBorderEdges", () => {
  it("finds clan borders and filters them to war pairs", () => {
    const edges = territoryBorderEdges(before);
    expect(edges.length).toBeGreaterThan(0);
    const m = asMap(before);
    for (const e of edges) {
      expect(m.get(key(e))).toBe(e.clanA);
      const n = e.dir === "east" ? { x: e.x + 1, y: e.y } : { x: e.x, y: e.y + 1 };
      expect(m.get(key(n))).toBe(e.clanB);
      expect(e.clanA).not.toBe(e.clanB);
    }
    const war = warBorderEdges(before, [["clan_hojo", "clan_takeda"]]);
    expect(war.length).toBeGreaterThan(0);
    expect(war.length).toBeLessThan(edges.length);
    for (const e of war)
      expect(new Set([e.clanA, e.clanB])).toEqual(new Set(["clan_hojo", "clan_takeda"]));
    // Pair order, duplicates and self-pairs do not matter.
    expect(warBorderEdges(before, [
      ["clan_takeda", "clan_hojo"],
      ["clan_hojo", "clan_takeda"],
      ["clan_hojo", "clan_hojo"],
    ])).toEqual(war);
    expect(warBorderEdges(before, [])).toEqual([]);
    // After Minowa falls, the hojo front moves: kokujin loses border edges.
    const kokujinEdges = (tiles: readonly TerritoryTile[]) =>
      territoryBorderEdges(tiles).filter(
        (e) => e.clanA === "clan_kokujin" || e.clanB === "clan_kokujin",
      ).length;
    expect(kokujinEdges(after)).toBeLessThan(kokujinEdges(before));
  });
});
