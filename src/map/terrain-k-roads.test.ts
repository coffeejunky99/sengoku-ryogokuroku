import { describe, expect, it } from "vitest";

import terrainKJson from "./data/tile-map-k.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainKData } from "./terrain-k";
import { kyushuNorthConnected, terrainKLinks, terrainKNodes } from "./terrain-k-roads";
import type { TileMapData } from "./tile-map";

const k = terrainKJson as unknown as TerrainKData;
const current = tileMapJson as unknown as TileMapData;
const nodes = terrainKNodes();
const links = terrainKLinks(k, current, nodes);

describe("Northern-Kyushu road tile paths on terrain K (MAP-139)", () => {
  it("measures all eight MAP-137 prototype roads", () => {
    expect(links).toHaveLength(8);
    expect(links.filter((l) => l.kind === "prototype")).toHaveLength(8);
    expect(kyushuNorthConnected(links)).toBe(true);
  });

  it("all nodes sit on K land tiles; Kanmon pair is adjacent land", () => {
    const byName = new Map(nodes.map((n) => [n.name, n]));
    expect(byName.get("櫛崎城")).toEqual({
      name: "櫛崎城", tile: { x: 45, y: 170 }, tileBasis: "anchor",
    });
    expect(byName.get("門司城")?.tile).toEqual({ x: 45, y: 171 });
    // The strait is not a sea tile at this scale: both banks land.
    expect(k.terrainRows[170]?.[45]).toBe("F");
    expect(k.terrainRows[171]?.[45]).toBe(".");
    for (const n of nodes) {
      expect(["S", "L", "R"], n.name).not.toContain(k.terrainRows[n.tile.y]?.[n.tile.x]);
    }
  });

  it("never crosses sea/lake or a third castle tile, paths contiguous", () => {
    const nodeTiles = new Set(nodes.map((n) => `${String(n.tile.x)},${String(n.tile.y)}`));
    for (const l of links) {
      const path = l.candidate.pathTiles;
      for (const [idx, t] of path.entries()) {
        expect(["S", "L"], `${l.fromName}->${l.toName}`).not.toContain(
          k.terrainRows[t.y]?.[t.x],
        );
        if (idx > 0 && idx < path.length - 1) {
          expect(nodeTiles.has(`${String(t.x)},${String(t.y)}`)).toBe(false);
        }
        const prev = path[idx - 1];
        if (prev) {
          expect(Math.max(Math.abs(t.x - prev.x), Math.abs(t.y - prev.y))).toBe(1);
        }
      }
      expect(l.detourRatio).toBeGreaterThanOrEqual(1);
      // Max measured ~1.14 (Moji->Umagatake coastal leg).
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
    expect(JSON.stringify(terrainKLinks(k, current, nodes))).toBe(JSON.stringify(links));
  });
});

const PINNED: [string, number, number, number, number, number][] = [
  ["櫛崎城->門司城", 1, 2, 0, 0, 1],
  ["門司城->馬ヶ岳城", 13.7, 13, 0, 0, 0],
  ["馬ヶ岳城->立花山城", 17, 18, 0, 0, 11],
  ["馬ヶ岳城->長岩城", 9.2, 9, 0, 2, 3],
  ["立花山城->宝満山城", 7.2, 7, 0, 1, 1],
  ["宝満山城->古処山城", 7.2, 7, 0, 2, 5],
  ["宝満山城->高祖城", 10.8, 11, 0, 1, 1],
  ["古処山城->長岩城", 12.2, 12, 0, 3, 9],
];
