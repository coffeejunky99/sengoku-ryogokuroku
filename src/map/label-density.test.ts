import { describe, expect, it } from "vitest";

import type { CastleDataset } from "./castles";
import castlesJson from "./data/castles-japan.json";
import tileMapJson from "./data/tile-map.v3.json";
import { projectToTile, type MapProjection } from "./expansion";
import { assessLabelDensity, type LabelCastle } from "./label-density";
import type { TileMapData } from "./tile-map";

const tileMap = tileMapJson as unknown as TileMapData & { projection: MapProjection };
const reference = (castlesJson as CastleDataset).castles;

// CJ's 19-castle set (2026-12-27 16:15, stage1-expansion=4): existing 10
// + ready 5 (Kawagoe/Utsunomiya/Yuki/Oshi/Komoro) + Edo/Takato (15:15,
// river-tile adjusted) + Karasawayama/Iwatsuki (16:15).
const addedIds = [
  "kawagoe-jo",
  "utsunomiya-jo",
  "yuki-jo",
  "oshi-jo",
  "komoro-jo",
  "edo-jo",
  "takato-jo",
  "karasawayama-jo",
  "iwatsuki-jo",
] as const;
// CJ's 1-tile land adjustments from the straight projection (15:15 note).
const adjustedTiles: Record<string, { x: number; y: number }> = {
  "edo-jo": { x: 78, y: 82 },
  "takato-jo": { x: 19, y: 77 },
};

const castles19: LabelCastle[] = [
  ...tileMap.castles.map((c) => ({
    id: c.id,
    name: c.name,
    tile: c.tile ?? {
      x: Math.floor(c.position.x / tileMap.tileSize),
      y: Math.floor(c.position.y / tileMap.tileSize),
    },
  })),
  ...addedIds.map((id) => {
    const ref = reference.find((c) => c.id === id);
    if (!ref) throw new Error(`missing reference castle ${id}`);
    const projected = projectToTile(
      tileMap.projection,
      tileMap.columns,
      tileMap.rows,
      ref.lon,
      ref.lat,
    );
    if (!projected) throw new Error(`reference castle out of bounds ${id}`);
    return { id, name: ref.name, tile: adjustedTiles[id] ?? projected };
  }),
];

const viewports = [
  { width: 568, height: 320 },
  { width: 844, height: 390 },
  { width: 1024, height: 600 },
  { width: 1280, height: 720 },
];

describe("19-castle label density at fit zoom", () => {
  it("builds CJ's 19-castle set with distinct tiles", () => {
    expect(castles19).toHaveLength(19);
    expect(new Set(castles19.map((c) => `${String(c.tile.x)},${String(c.tile.y)}`)).size).toBe(19);
  });

  it("current nearest-only side rule collides on phone fit zoom", () => {
    const [phone, phoneWide, tablet, desktop] = assessLabelDensity(
      castles19,
      tileMap.columns,
      tileMap.rows,
      tileMap.tileSize,
      viewports,
    );
    // Measured 2026-12-27: the Kanto chain is the problem, not the west.
    expect(phone?.currentOverlaps).toHaveLength(5);
    expect(phoneWide?.currentOverlaps).toHaveLength(3);
    expect(tablet?.currentOverlaps).toHaveLength(1);
    expect(desktop?.currentOverlaps).toHaveLength(0);
    const phonePairs = (phone?.currentOverlaps ?? []).map((o) =>
      [o.aId, o.bId].sort().join("|"),
    );
    expect(phonePairs).toContain("castle_hachigata|castle_minowa");
    expect(phonePairs).toContain("castle_hachigata|oshi-jo");
  });

  it("greedy side+shift placement removes every overlap at all sizes", () => {
    const assessments = assessLabelDensity(
      castles19,
      tileMap.columns,
      tileMap.rows,
      tileMap.tileSize,
      viewports,
    );
    for (const a of assessments) {
      expect(a.greedyOverlaps, `${String(a.viewport.width)}x${String(a.viewport.height)}`)
        .toHaveLength(0);
      expect(a.greedyPlacement).toHaveLength(19);
    }
  });

  it("is deterministic and keeps unconstrained castles below/unshifted", () => {
    const run = () =>
      assessLabelDensity(castles19, tileMap.columns, tileMap.rows, tileMap.tileSize, viewports);
    expect(run()).toEqual(run());
    const phone = run()[0];
    const kasugayama = phone?.greedyPlacement.find((p) => p.castleId === "castle_kasugayama");
    expect(kasugayama).toEqual({ castleId: "castle_kasugayama", side: "below", dxLogical: 0 });
  });
});

// 21 castles = CJ's 19 + Kurokawa/Tsuchiura on the terrain-expansion
// option-A grid (107x124, pad north 8 / east 11; terrain-expansion.ts).
// Existing castles shift y+8 only; the two targets sit at their planned
// expanded tiles. CJ's current wide display shows only home/focus names
// (2026-12-27 19:15), so this is the all-names upper bound if that spec
// is ever relaxed; it does not ask CJ to change the spec.
const castles21: LabelCastle[] = [
  ...castles19.map((c) => ({ ...c, tile: { x: c.tile.x, y: c.tile.y + 8 } })),
  { id: "aizu-wakamatsu-jo", name: "黒川城", tile: { x: 84, y: 12 } },
  { id: "tsuchiura-jo", name: "土浦城", tile: { x: 94, y: 74 } },
];

describe("21-castle label density on the expanded 107x124 grid", () => {
  it("builds the 21-castle set with distinct tiles inside the grid", () => {
    expect(castles21).toHaveLength(21);
    expect(new Set(castles21.map((c) => `${String(c.tile.x)},${String(c.tile.y)}`)).size).toBe(21);
    for (const c of castles21) {
      expect(c.tile.x).toBeGreaterThanOrEqual(0);
      expect(c.tile.x).toBeLessThan(107);
      expect(c.tile.y).toBeGreaterThanOrEqual(0);
      expect(c.tile.y).toBeLessThan(124);
    }
  });

  it("current rule collides more at phone size; greedy clears with fine shifts", () => {
    const assessments = assessLabelDensity(castles21, 107, 124, tileMap.tileSize, viewports);
    // Measured 2026-12-27: wider grid lowers fit zoom, so the Kanto
    // chain gains a pair (Fukashi x Komoro) at 568x320 vs 19 castles.
    expect(assessments.map((a) => a.currentOverlaps.length)).toEqual([6, 3, 1, 0]);
    const phone = assessments[0];
    const pairs = (phone?.currentOverlaps ?? []).map((o) => [o.aId, o.bId].sort().join("|"));
    expect(pairs).toContain("iwatsuki-jo|yuki-jo");
    expect(pairs).toContain("castle_fukashi|komoro-jo");
    // Neither new castle collides under the current rule: both are
    // isolated, so the risk stays in the existing Kanto/Shinano chains.
    expect(pairs.some((p) => p.includes("aizu-wakamatsu-jo"))).toBe(false);
    expect(pairs.some((p) => p.includes("tsuchiura-jo"))).toBe(false);
    for (const a of assessments) expect(a.greedyOverlaps).toHaveLength(0);
    const karasawayama = phone?.greedyPlacement.find((p) => p.castleId === "karasawayama-jo");
    // -80 before the flag penalty (2026-12-28 MAP-102); avoiding
    // neighbours' flags also halves this shift.
    expect(karasawayama?.dxLogical).toBe(-48);
  });
});

// 23 castles = CJ's 19 shifted onto terrain B (117x128, pad north 12)
// + Kurokawa/Tsuchiura/Nihonmatsu/Mito at their B target tiles
// (tile-map-b.v1.json targetCastles). CJ integrated all 23 privately
// 2026-12-28 13:15-16:15 (stage5-8); wide display still shows only
// home/focus names, so this is the all-names upper bound on the B grid.
const castles23: LabelCastle[] = [
  ...castles19.map((c) => ({ ...c, tile: { x: c.tile.x, y: c.tile.y + 12 } })),
  { id: "aizu-wakamatsu-jo", name: "黒川城", tile: { x: 84, y: 16 } },
  { id: "tsuchiura-jo", name: "土浦城", tile: { x: 94, y: 78 } },
  { id: "nihonmatsu-jo", name: "二本松城", tile: { x: 102, y: 12 } },
  { id: "mito-jo", name: "水戸城", tile: { x: 104, y: 65 } },
];

describe("23-castle label density on terrain B 117x128", () => {
  it("builds the 23-castle set with distinct tiles inside the B grid", () => {
    expect(castles23).toHaveLength(23);
    expect(new Set(castles23.map((c) => `${String(c.tile.x)},${String(c.tile.y)}`)).size).toBe(23);
    for (const c of castles23) {
      expect(c.tile.x).toBeGreaterThanOrEqual(0);
      expect(c.tile.x).toBeLessThan(117);
      expect(c.tile.y).toBeGreaterThanOrEqual(0);
      expect(c.tile.y).toBeLessThan(128);
    }
  });

  it("current rule collides 8/5/1/0; fine-shift greedy clears all sizes", () => {
    const assessments = assessLabelDensity(castles23, 117, 128, tileMap.tileSize, viewports);
    // Measured 2026-12-28: the wider B grid lowers fit zoom, so the
    // Kanto/Shinano chains gain pairs vs 21 castles, and the new
    // Kurokawa x Nihonmatsu pair appears at 568x320. Tsuchiura/Mito
    // never collide. MAP-100 concluded greedy+refinement leaves
    // Yuki x Karasawayama at 568x320, but that used 32px shift steps:
    // 16px steps clear every label (max shift 80) at the same 13px font,
    // so all-names display needs neither a smaller font nor a
    // home/focus-only restriction on geometry grounds alone.
    expect(assessments.map((a) => a.currentOverlaps.length)).toEqual([8, 5, 1, 0]);
    const phone = assessments[0];
    const pairs = (phone?.currentOverlaps ?? []).map((o) => [o.aId, o.bId].sort().join("|"));
    expect(pairs).toContain("aizu-wakamatsu-jo|nihonmatsu-jo");
    expect(pairs.some((p) => p.includes("tsuchiura-jo"))).toBe(false);
    expect(pairs.some((p) => p.includes("mito-jo"))).toBe(false);
    expect(assessments.map((a) => a.greedyOverlaps.length)).toEqual([0, 0, 0, 0]);
    const maxDx = Math.max(
      ...(phone?.greedyPlacement.map((p) => Math.abs(p.dxLogical)) ?? []),
    );
    // 80 label-only; 96 once flag avoidance is in the cost (MAP-102).
    expect(maxDx).toBeLessThanOrEqual(96);
    // The 32px-step grid really is the blocker, not the font size:
    // coarse steps leave the pair even at ±160, while capping the
    // label scale at 1.6 (~12.1px effective) also clears it coarsely.
    const coarse = Array.from({ length: 11 }, (_, i) => -160 + i * 32);
    // Label-only cost: with the flag penalty (MAP-102) even coarse
    // steps clear, which would hide the granularity regression.
    const coarseRun = assessLabelDensity(castles23, 117, 128, tileMap.tileSize, viewports, {
      shiftOptions: coarse,
      flagPenaltyWeight: 0,
    });
    expect(coarseRun.map((a) => a.greedyOverlaps.length)).toEqual([1, 0, 0, 0]);
    const smallerFont = assessLabelDensity(castles23, 117, 128, tileMap.tileSize, viewports, {
      shiftOptions: coarse,
      labelScaleCap: 1.6,
    });
    expect(smallerFont.map((a) => a.greedyOverlaps.length)).toEqual([0, 0, 0, 0]);
  });

  it("flag penalty stops labels covering neighbours' flags; no viewport overflow", () => {
    // Measured 2026-12-28 (MAP-102): label-only cost fully covers
    // three neighbours' flags at 568x320 (52px2 = the whole flag)
    // and leaves 8/6/2/1 label-flag overlaps across sizes. Weight
    // 0.1 in the greedy cost cuts that to 3/0/0/0 (phone remainder
    // partial: Komoro over Katsurao 25.1, Karasawayama over Minowa
    // 7.4, Kawagoe over Hachigata 0.7) with labels still clear.
    const labelOnly = assessLabelDensity(castles23, 117, 128, tileMap.tileSize, viewports, {
      flagPenaltyWeight: 0,
    });
    expect(labelOnly.map((a) => a.greedyFlagOverlaps.length)).toEqual([8, 6, 2, 1]);
    const withFlags = assessLabelDensity(castles23, 117, 128, tileMap.tileSize, viewports);
    expect(withFlags.map((a) => a.greedyFlagOverlaps.length)).toEqual([3, 0, 0, 0]);
    expect(withFlags.map((a) => a.greedyOverlaps.length)).toEqual([0, 0, 0, 0]);
    for (const a of withFlags) expect(a.greedyViewportOverflow).toHaveLength(0);
    // Thinnest margin is the phone: 0.59px between the closest pair,
    // so real Phaser metrics still need a real-screen check.
    expect(withFlags[0]?.greedyMinGapPx).toBeGreaterThan(0.5);
    expect(withFlags[0]?.greedyMinGapPx).toBeLessThan(0.7);
  });

  it("clears labels even if real text runs 10% wider than approximated", () => {
    // Bold capital labels / real metrics vs the 1em-per-character
    // approximation: +10% width still clears every size; +15% leaves
    // phone collisions, so the margin is between the two.
    const wider = assessLabelDensity(castles23, 117, 128, tileMap.tileSize, viewports, {
      textWidthFactor: 1.1,
    });
    expect(wider.map((a) => a.greedyOverlaps.length)).toEqual([0, 0, 0, 0]);
    const muchWider = assessLabelDensity(castles23, 117, 128, tileMap.tileSize, viewports, {
      textWidthFactor: 1.15,
    });
    expect(muchWider[0]?.greedyOverlaps.length).toBeGreaterThan(0);
  });
});


