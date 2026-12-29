import { describe, expect, it } from "vitest";

import terrainCJson from "./data/tile-map-c.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainCData } from "./terrain-c";
import { terrainCLinks, terrainCNodes, tokaiConnected } from "./terrain-c-roads";
import type { TileMapData } from "./tile-map";

const c = terrainCJson as unknown as TerrainCData;
const current = tileMapJson as unknown as TileMapData;
const nodes = terrainCNodes(current);
const links = terrainCLinks(c, current, nodes);

describe("Tokai road tile paths on terrain C (MAP-114)", () => {
  it("measures all eight MAP-112 roads (4 historical-corridor, 4 prototype)", () => {
    expect(links).toHaveLength(8);
    expect(links.filter((l) => l.kind === "historical-corridor")).toHaveLength(4);
    expect(links.filter((l) => l.kind === "prototype")).toHaveLength(4);
    expect(tokaiConnected(links)).toBe(true);
  });

  it("reconciles anchors: existing tiles shifted, Takato suggested land", () => {
    const byName = new Map(nodes.map((n) => [n.name, n]));
    expect(byName.get("躑躅ヶ崎館")).toEqual({
      name: "躑躅ヶ崎館", tile: { x: 75, y: 94 }, tileBasis: "existing-shifted",
    });
    expect(byName.get("小田原城")?.tile).toEqual({ x: 97, y: 114 });
    expect(byName.get("高遠城")).toEqual({
      name: "高遠城", tile: { x: 59, y: 89 }, tileBasis: "projected-suggested-land",
    });
    // Projected anchors from MAP-112 land on river tiles; nodes do not.
    expect(c.terrainRows[95]?.[76]).toBe("R");
    expect(c.terrainRows[89]?.[58]).toBe("R");
    for (const n of nodes) {
      expect(["S", "L", "R"], n.name).not.toContain(c.terrainRows[n.tile.y]?.[n.tile.x]);
    }
  });

  it("never crosses sea/lake or a third castle tile, paths contiguous", () => {
    const nodeTiles = new Set(nodes.map((n) => `${String(n.tile.x)},${String(n.tile.y)}`));
    for (const l of links) {
      const path = l.candidate.pathTiles;
      for (const [i, t] of path.entries()) {
        expect(["S", "L"], `${l.fromName}->${l.toName}`).not.toContain(
          c.terrainRows[t.y]?.[t.x],
        );
        if (i > 0 && i < path.length - 1) {
          expect(nodeTiles.has(`${String(t.x)},${String(t.y)}`)).toBe(false);
        }
        const prev = path[i - 1];
        if (prev) {
          expect(Math.max(Math.abs(t.x - prev.x), Math.abs(t.y - prev.y))).toBe(1);
        }
      }
      expect(l.detourRatio).toBeGreaterThanOrEqual(1);
      expect(l.detourRatio).toBeLessThan(1.25);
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
    expect(JSON.stringify(terrainCLinks(c, current, nodes))).toBe(JSON.stringify(links));
  });
});

const PINNED: [string, number, number, number, number, number][] = [
  ["小田原城->駿府城", 35.5, 29, 0, 0, 13],
  ["駿府城->掛川城", 16.7, 14, 1, 0, 3],
  ["掛川城->浜松城", 12.1, 11, 0, 0, 0],
  ["浜松城->岡崎城", 24.6, 21, 0, 0, 6],
  ["岡崎城->犬山城", 22.3, 20, 1, 0, 0],
  ["犬山城->岐阜城", 6.8, 7, 0, 0, 1],
  ["躑躅ヶ崎館->駿府城", 37.6, 34, 2, 2, 17],
  ["高遠城->浜松城", 55, 51, 1, 1, 37],
];
