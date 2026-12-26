import { describe, expect, it } from "vitest";

import type { CastleDataset } from "./castles";
import castlesJson from "./data/castles-japan.json";
import tileMapJson from "./data/tile-map.v3.json";
import { planStage1Expansion, projectToTile, type MapProjection } from "./expansion";
import type { TileMapData } from "./tile-map";

const castles = (castlesJson as CastleDataset).castles;
const tileMap = tileMapJson as unknown as TileMapData & { projection: MapProjection };
const plan = planStage1Expansion(castles, tileMap, tileMap.projection);
const byName = new Map(plan.map((c) => [c.name, c]));

describe("stage-1 expansion plan (current map bounds)", () => {
  it("finds 26 reference castles inside the current bounds: 10 existing + 16 new", () => {
    expect(plan).toHaveLength(26);
    expect(plan.filter((c) => c.existing)).toHaveLength(10);
    expect(plan.filter((c) => !c.existing).map((c) => c.name).sort()).toEqual(
      [
        "会津若松城", "江戸城", "川越城", "佐倉城", "宇都宮城", "唐沢山城",
        "結城城", "土浦城", "忍城", "岩槻城", "甲府城", "高遠城",
        "上田城", "小諸城", "駿府城", "高島城",
      ].sort(),
    );
  });

  it("projects existing castles within 1 tile of their placed tiles", () => {
    // Placed tiles avoid water by up to 1 tile vs straight projection.
    for (const placed of tileMap.castles) {
      const candidate = byName.get(placed.name === "松山城" ? "松山城（武蔵）" : placed.name);
      expect(candidate, placed.name).toBeDefined();
      if (!candidate || !placed.tile) continue;
      expect(Math.abs(candidate.tile.x - placed.tile.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(candidate.tile.y - placed.tile.y)).toBeLessThanOrEqual(1);
    }
  });

  it("flags placement problems among the 16 new candidates", () => {
    const issuesOf = (name: string) => byName.get(name)?.issues ?? [];
    expect(issuesOf("高島城")).toContain("on-water"); // projected onto Lake Suwa tile
    expect(issuesOf("江戸城")).toContain("on-river");
    expect(issuesOf("甲府城")).toContain("close-to-existing"); // 1 tile from 躑躅ヶ崎館
    expect(issuesOf("駿府城")).toContain("near-edge"); // southern border
    expect(issuesOf("佐倉城")).toContain("near-edge"); // eastern border
    expect(issuesOf("土浦城")).toContain("near-edge");
    expect(issuesOf("会津若松城")).not.toContain("near-edge"); // y=4, just inside
    expect(plan.some((c) => c.issues.includes("duplicate-tile"))).toBe(false);
  });

  it("suggests a nearby land tile for water/river candidates", () => {
    for (const c of plan) {
      if (c.issues.includes("on-water") || c.issues.includes("on-river")) {
        expect(c.suggestedTile, c.name).not.toBeNull();
        expect([".", "F", "M"]).toContain(c.suggestedTile?.terrain);
      } else {
        expect(c.suggestedTile, c.name).toBeNull();
      }
    }
  });

  it("counts unconfirmed kamon and composite factions among new candidates", () => {
    const fresh = plan.filter((c) => !c.existing);
    expect(fresh.filter((c) => c.issues.includes("kamon-unconfirmed")).length).toBeGreaterThan(0);
    expect(fresh.filter((c) => c.issues.includes("faction-composite")).map((c) => c.name)).toContain("駿府城");
  });

  it("rejects coordinates outside the projection bounds", () => {
    expect(projectToTile(tileMap.projection, tileMap.columns, tileMap.rows, 130, 33)).toBeNull();
    expect(projectToTile(tileMap.projection, tileMap.columns, tileMap.rows, 139, 36)).not.toBeNull();
  });
});
