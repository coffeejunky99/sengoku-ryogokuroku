import { describe, expect, it } from "vitest";

import type { CastleDataset } from "./castles";
import castlesJson from "./data/castles-japan.json";
import tileMapJson from "./data/tile-map.v3.json";
import { planStage1Expansion, type MapProjection } from "./expansion";
import { stage1Readiness } from "./expansion-readiness";
import { readyCastleRoads } from "./expansion-roads";
import type { TileMapData } from "./tile-map";

const castles = (castlesJson as CastleDataset).castles;
const tileMap = tileMapJson as unknown as TileMapData & { projection: MapProjection };
const plan = planStage1Expansion(castles, tileMap, tileMap.projection);
const roads = readyCastleRoads(tileMap, plan, stage1Readiness(plan));
const byName = new Map(roads.map((r) => [r.name, r]));

describe("ready-castle road connection candidates", () => {
  it("covers exactly the five ready castles with land paths to existing castles", () => {
    expect(roads.map((r) => r.name).sort()).toEqual(
      ["川越城", "宇都宮城", "結城城", "忍城", "小諸城"].sort(),
    );
    for (const r of roads) {
      expect(r.toExisting, r.name).toHaveLength(2);
      expect(r.toReadyPeer, r.name).not.toBeNull();
      expect(r.roadSpur, r.name).not.toBeNull();
    }
  });

  it("never crosses sea/lake or a third castle tile", () => {
    const castleTiles = new Set(
      [
        ...tileMap.castles.map((c) => c.tile),
        ...roads.map((r) => r.tile),
      ].map((t) => `${String(t?.x)},${String(t?.y)}`),
    );
    for (const r of roads) {
      const links = [...r.toExisting, r.toReadyPeer, r.roadSpur];
      for (const link of links) {
        if (!link) continue;
        expect(link.pathTiles[0]).toEqual(r.tile);
        expect(link.pathTiles[link.pathTiles.length - 1]).toEqual(link.targetTile);
        for (const t of link.pathTiles) {
          expect(["S", "L"]).not.toContain(tileMap.terrainRows[t.y]?.[t.x]);
          const isEndpoint =
            (t.x === r.tile.x && t.y === r.tile.y) ||
            (t.x === link.targetTile.x && t.y === link.targetTile.y);
          if (!isEndpoint) expect(castleTiles.has(`${String(t.x)},${String(t.y)}`)).toBe(false);
        }
        // 8-direction contiguity, matching the road network convention.
        for (let i = 1; i < link.pathTiles.length; i++) {
          const a = link.pathTiles[i - 1];
          const b = link.pathTiles[i];
          if (!a || !b) continue;
          expect(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))).toBe(1);
        }
      }
    }
  });

  it("Kawagoe and Komoro are short spurs off the existing road network", () => {
    // Both project within a few tiles of an existing road tile, so they
    // can join with almost no new road drawing.
    expect(byName.get("川越城")?.roadSpur?.newRoadTiles).toBeLessThanOrEqual(3);
    expect(byName.get("小諸城")?.roadSpur?.newRoadTiles).toBeLessThanOrEqual(2);
    expect(byName.get("忍城")?.toExisting[0]?.targetName).toBe("松山城");
  });

  it("the eastern pair links to each other far shorter than to existing castles", () => {
    const utsunomiya = byName.get("宇都宮城");
    const yuki = byName.get("結城城");
    expect(utsunomiya?.toReadyPeer?.targetName).toBe("結城城");
    expect(yuki?.toReadyPeer?.targetName).toBe("宇都宮城");
    // A Yuki-Utsunomiya trunk plus one spur west beats two long spurs.
    expect(utsunomiya?.toReadyPeer?.pathLengthTiles ?? Infinity).toBeLessThan(
      (utsunomiya?.toExisting[0]?.pathLengthTiles ?? 0) / 2,
    );
    expect(yuki?.toExisting[0]?.targetName).toBe("松山城");
  });

  it("is deterministic", () => {
    const again = readyCastleRoads(tileMap, plan, stage1Readiness(plan));
    expect(JSON.stringify(again)).toBe(JSON.stringify(roads));
  });
});
