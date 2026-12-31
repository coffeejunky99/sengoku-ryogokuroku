import { describe, expect, it } from "vitest";

import terrainHJson from "./data/tile-map-h.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainHData } from "./terrain-h";
import { bitchuConnected, terrainHLinks, terrainHNodes } from "./terrain-h-roads";
import type { TileMapData } from "./tile-map";

const h = terrainHJson as unknown as TerrainHData;
const current = tileMapJson as unknown as TileMapData;
const nodes = terrainHNodes();
const links = terrainHLinks(h, current, nodes);

describe("Bitchu/Bingo/Inaba road tile paths on terrain H (MAP-129)", () => {
  it("measures all nine MAP-127 roads (4 historical-corridor, 5 prototype)", () => {
    expect(links).toHaveLength(9);
    expect(links.filter((l) => l.kind === "historical-corridor")).toHaveLength(4);
    expect(links.filter((l) => l.kind === "prototype")).toHaveLength(5);
    expect(bitchuConnected(links)).toBe(true);
  });

  it("reconciles nodes: Matsuyama on suggested land tile, rest on H land", () => {
    const byName = new Map(nodes.map((n) => [n.name, n]));
    expect(byName.get("備中松山城")).toEqual({
      name: "備中松山城", tile: { x: 45, y: 134 }, tileBasis: "projected-suggested-land",
    });
    // Projection tile stays river in the data; not substituted.
    expect(h.terrainRows[134]?.[44]).toBe("R");
    expect(byName.get("岡山城")?.tile).toEqual({ x: 55, y: 140 });
    for (const n of nodes) {
      expect(["S", "L", "R"], n.name).not.toContain(h.terrainRows[n.tile.y]?.[n.tile.x]);
    }
  });

  it("never crosses sea/lake or a third castle tile, paths contiguous", () => {
    const nodeTiles = new Set(nodes.map((n) => `${String(n.tile.x)},${String(n.tile.y)}`));
    for (const l of links) {
      const path = l.candidate.pathTiles;
      for (const [i, t] of path.entries()) {
        expect(["S", "L"], `${l.fromName}->${l.toName}`).not.toContain(
          h.terrainRows[t.y]?.[t.x],
        );
        if (i > 0 && i < path.length - 1) {
          expect(nodeTiles.has(`${String(t.x)},${String(t.y)}`)).toBe(false);
        }
        const prev = path[i - 1];
        if (prev) {
          expect(Math.max(Math.abs(t.x - prev.x), Math.abs(t.y - prev.y))).toBe(1);
        }
      }
      // Max measured ~1.13 (Takeda->Wakasa-Onigajo over the
      // Tajima/Inaba ridge); all others <1.09.
      expect(l.detourRatio).toBeGreaterThanOrEqual(1);
      expect(l.detourRatio).toBeLessThan(1.15);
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
    expect(JSON.stringify(terrainHLinks(h, current, nodes))).toBe(JSON.stringify(links));
  });
});

const PINNED: [string, number, number, number, number, number][] = [
  ["岡山城->猿掛城", 11.8, 12, 1, 0, 2],
  ["猿掛城->神辺城", 10.7, 10, 0, 0, 2],
  ["神辺城->三原城", 12.5, 11, 0, 0, 2],
  ["猿掛城->備中松山城", 8.4, 9, 1, 0, 8],
  ["備中松山城->神辺城", 16.1, 13, 1, 0, 7],
  ["鶴山城->若桜鬼ヶ城", 19.6, 16, 1, 2, 8],
  ["若桜鬼ヶ城->鳥取城", 10.1, 9, 0, 1, 5],
  ["竹田城->若桜鬼ヶ城", 18.1, 17, 0, 6, 11],
  ["此隅山城->鳥取城", 22.4, 23, 0, 1, 18],
];
