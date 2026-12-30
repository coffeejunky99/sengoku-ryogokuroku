import { describe, expect, it } from "vitest";

import terrainEJson from "./data/tile-map-e.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainEData } from "./terrain-e";
import { kinkiConnected, terrainELinks, terrainENodes } from "./terrain-e-roads";
import type { TileMapData } from "./tile-map";

const e = terrainEJson as unknown as TerrainEData;
const current = tileMapJson as unknown as TileMapData;
const nodes = terrainENodes();
const links = terrainELinks(e, current, nodes);

describe("Kinki road tile paths on terrain E (MAP-120)", () => {
  it("measures all seven MAP-118 roads (1 historical-corridor, 6 prototype)", () => {
    expect(links).toHaveLength(7);
    expect(links.filter((l) => l.kind === "historical-corridor")).toHaveLength(1);
    expect(links.filter((l) => l.kind === "prototype")).toHaveLength(6);
    expect(kinkiConnected(links)).toBe(true);
  });

  it("reconciles nodes: anchors on E tiles, Shoryuji on suggested land", () => {
    const byName = new Map(nodes.map((n) => [n.name, n]));
    expect(byName.get("勝龍寺城")).toEqual({
      name: "勝龍寺城", tile: { x: 21, y: 129 }, tileBasis: "projected-suggested-land",
    });
    expect(byName.get("坂本城")?.tile).toEqual({ x: 28, y: 123 });
    expect(byName.get("観音寺城")?.tile).toEqual({ x: 38, y: 119 });
    // Shoryuji's straight projection is a river tile; no node sits on one.
    expect(e.terrainRows[129]?.[22]).toBe("R");
    for (const n of nodes) {
      expect(["S", "L", "R"], n.name).not.toContain(e.terrainRows[n.tile.y]?.[n.tile.x]);
    }
  });

  it("never crosses sea/lake or a third castle tile, paths contiguous", () => {
    const nodeTiles = new Set(nodes.map((n) => `${String(n.tile.x)},${String(n.tile.y)}`));
    for (const l of links) {
      const path = l.candidate.pathTiles;
      for (const [i, t] of path.entries()) {
        expect(["S", "L"], `${l.fromName}->${l.toName}`).not.toContain(
          e.terrainRows[t.y]?.[t.x],
        );
        if (i > 0 && i < path.length - 1) {
          expect(nodeTiles.has(`${String(t.x)},${String(t.y)}`)).toBe(false);
        }
        const prev = path[i - 1];
        if (prev) {
          expect(Math.max(Math.abs(t.x - prev.x), Math.abs(t.y - prev.y))).toBe(1);
        }
      }
      // No material detour: every corridor stays within 1.2x of the
      // straight line (max measured 1.15, Shoryuji->Iimori and
      // Tamonyama->Okawachi).
      expect(l.detourRatio).toBeGreaterThanOrEqual(1);
      expect(l.detourRatio).toBeLessThan(1.2);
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
    expect(JSON.stringify(terrainELinks(e, current, nodes))).toBe(JSON.stringify(links));
  });
});

const PINNED: [string, number, number, number, number, number][] = [
  ["観音寺城->神戸城", 21.1, 18, 0, 0, 6],
  ["神戸城->大河内城", 16.7, 16, 0, 0, 1],
  ["坂本城->勝龍寺城", 9.5, 8, 1, 0, 3],
  ["勝龍寺城->飯盛城", 9.2, 9, 0, 0, 4],
  ["飯盛城->多聞山城", 6.8, 7, 0, 0, 1],
  ["飯盛城->高屋城", 8.4, 9, 0, 0, 1],
  ["多聞山城->大河内城", 27.6, 24, 1, 0, 10],
];
