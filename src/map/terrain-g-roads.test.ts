import { describe, expect, it } from "vitest";

import terrainGJson from "./data/tile-map-g.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainGData } from "./terrain-g";
import { bizenConnected, terrainGLinks, terrainGNodes } from "./terrain-g-roads";
import type { TileMapData } from "./tile-map";

const g = terrainGJson as unknown as TerrainGData;
const current = tileMapJson as unknown as TileMapData;
const nodes = terrainGNodes();
const links = terrainGLinks(g, current, nodes);

describe("Bizen/Mimasaka/Tajima road tile paths on terrain G (MAP-126)", () => {
  it("measures all nine MAP-124 roads (2 historical-corridor, 7 prototype)", () => {
    expect(links).toHaveLength(9);
    expect(links.filter((l) => l.kind === "historical-corridor")).toHaveLength(2);
    expect(links.filter((l) => l.kind === "prototype")).toHaveLength(7);
    expect(bizenConnected(links)).toBe(true);
  });

  it("reconciles nodes: candidates and anchors on G land tiles", () => {
    const byName = new Map(nodes.map((n) => [n.name, n]));
    expect(byName.get("姫路城")?.tile).toEqual({ x: 50, y: 132 });
    expect(byName.get("黒井城")).toEqual({
      name: "黒井城", tile: { x: 65, y: 117 }, tileBasis: "anchor",
    });
    for (const n of nodes) {
      expect(["S", "L", "R"], n.name).not.toContain(g.terrainRows[n.tile.y]?.[n.tile.x]);
    }
  });

  it("never crosses sea/lake or a third castle tile, paths contiguous", () => {
    const nodeTiles = new Set(nodes.map((n) => `${String(n.tile.x)},${String(n.tile.y)}`));
    for (const l of links) {
      const path = l.candidate.pathTiles;
      for (const [i, t] of path.entries()) {
        expect(["S", "L"], `${l.fromName}->${l.toName}`).not.toContain(
          g.terrainRows[t.y]?.[t.x],
        );
        if (i > 0 && i < path.length - 1) {
          expect(nodeTiles.has(`${String(t.x)},${String(t.y)}`)).toBe(false);
        }
        const prev = path[i - 1];
        if (prev) {
          expect(Math.max(Math.abs(t.x - prev.x), Math.abs(t.y - prev.y))).toBe(1);
        }
      }
      // Max measured ~1.27 (Tenjinyama->Kakuzan, which bends around
      // the Yoshii river headwaters); all others <1.15.
      expect(l.detourRatio).toBeGreaterThanOrEqual(1);
      expect(l.detourRatio).toBeLessThan(1.3);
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
    expect(JSON.stringify(terrainGLinks(g, current, nodes))).toBe(JSON.stringify(links));
  });
});

const PINNED: [string, number, number, number, number, number][] = [
  ["姫路城->天神山城", 20, 21, 0, 0, 9],
  ["天神山城->金川城", 7.8, 8, 0, 0, 5],
  ["天神山城->岡山城", 10.9, 9, 0, 0, 3],
  ["金川城->岡山城", 6.8, 7, 0, 0, 4],
  ["金川城->鶴山城", 11.8, 12, 0, 0, 6],
  ["天神山城->鶴山城", 13.1, 12, 0, 0, 7],
  ["鶴山城->竹田城", 35.1, 32, 1, 1, 23],
  ["竹田城->此隅山城", 8.4, 9, 0, 0, 8],
  ["黒井城->竹田城", 12.1, 11, 0, 0, 9],
];
