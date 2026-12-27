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
