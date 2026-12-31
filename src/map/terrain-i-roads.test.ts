import { describe, expect, it } from "vitest";

import terrainIJson from "./data/tile-map-i.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainIData } from "./terrain-i";
import { akiConnected, terrainILinks, terrainINodes } from "./terrain-i-roads";
import type { TileMapData } from "./tile-map";

const i = terrainIJson as unknown as TerrainIData;
const current = tileMapJson as unknown as TileMapData;
const nodes = terrainINodes();
const links = terrainILinks(i, current, nodes);

describe("Aki/Izumo/Hoki/Iwami road tile paths on terrain I (MAP-132)", () => {
  it("measures all seven MAP-130 roads (3 historical-corridor, 4 prototype)", () => {
    expect(links).toHaveLength(7);
    expect(links.filter((l) => l.kind === "historical-corridor")).toHaveLength(3);
    expect(links.filter((l) => l.kind === "prototype")).toHaveLength(4);
    expect(akiConnected(links)).toBe(true);
  });

  it("reconciles nodes: Yoshida-Koriyama/Matsuyama on suggested land, rest on I land", () => {
    const byName = new Map(nodes.map((n) => [n.name, n]));
    expect(byName.get("吉田郡山城")).toEqual({
      name: "吉田郡山城", tile: { x: 42, y: 140 }, tileBasis: "projected-suggested-land",
    });
    // Projection tiles stay river in the data; not substituted.
    expect(i.terrainRows[140]?.[43]).toBe("R");
    expect(byName.get("備中松山城")).toEqual({
      name: "備中松山城", tile: { x: 77, y: 134 }, tileBasis: "projected-suggested-land",
    });
    expect(i.terrainRows[134]?.[76]).toBe("R");
    expect(byName.get("三原城")?.tile).toEqual({ x: 57, y: 152 });
    expect(byName.get("鳥取城")?.tile).toEqual({ x: 98, y: 103 });
    for (const n of nodes) {
      expect(["S", "L", "R"], n.name).not.toContain(i.terrainRows[n.tile.y]?.[n.tile.x]);
    }
  });

  it("never crosses sea/lake or a third castle tile, paths contiguous", () => {
    const nodeTiles = new Set(nodes.map((n) => `${String(n.tile.x)},${String(n.tile.y)}`));
    for (const l of links) {
      const path = l.candidate.pathTiles;
      for (const [idx, t] of path.entries()) {
        expect(["S", "L"], `${l.fromName}->${l.toName}`).not.toContain(
          i.terrainRows[t.y]?.[t.x],
        );
        if (idx > 0 && idx < path.length - 1) {
          expect(nodeTiles.has(`${String(t.x)},${String(t.y)}`)).toBe(false);
        }
        const prev = path[idx - 1];
        if (prev) {
          expect(Math.max(Math.abs(t.x - prev.x), Math.abs(t.y - prev.y))).toBe(1);
        }
      }
      // Max measured ~1.083 (Gassantoda->Ueshi along the Sanindo
      // corridor); all others <1.083.
      expect(l.detourRatio).toBeGreaterThanOrEqual(1);
      expect(l.detourRatio).toBeLessThan(1.09);
    }
  });

  it("pins measured lengths and crossings (drawing effort, not march rules)", () => {
    const summary = links.map((l) => [
      `${l.fromName}->${l.toName}`,
      Math.round(l.candidate.pathLengthTiles * 10) / 10,
      l.candidate.pathTiles.length,
      l.candidate.riverTiles,
      l.candidate.mountainTiles,
      l.forestTiles,
    ]);
    expect(summary).toEqual(PINNED);
  });

  it("is deterministic", () => {
    expect(JSON.stringify(terrainILinks(i, current, nodes))).toBe(JSON.stringify(links));
  });
});

const PINNED: [string, number, number, number, number, number][] = [
  ["三原城->佐東銀山城", 24.2, 24, 1, 0, 8],
  ["佐東銀山城->吉田郡山城", 12.9, 11, 2, 0, 9],
  ["吉田郡山城->日野山城", 8.2, 8, 1, 0, 7],
  ["日野山城->山吹城", 16.8, 17, 2, 1, 12],
  ["山吹城->月山富田城", 31.6, 28, 1, 0, 13],
  ["月山富田城->羽衣石城", 28.5, 27, 0, 0, 4],
  ["羽衣石城->鳥取城", 13.2, 13, 0, 0, 6],
];
