import { describe, expect, it } from "vitest";

import terrainDJson from "./data/tile-map-d.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainDData } from "./terrain-d";
import { minoOmiConnected, terrainDLinks, terrainDNodes } from "./terrain-d-roads";
import type { TileMapData } from "./tile-map";

const d = terrainDJson as unknown as TerrainDData;
const current = tileMapJson as unknown as TileMapData;
const nodes = terrainDNodes();
const links = terrainDLinks(d, current, nodes);

describe("Mino/Omi road tile paths on terrain D (MAP-117)", () => {
  it("measures all seven MAP-115 roads (2 historical-corridor, 5 prototype)", () => {
    expect(links).toHaveLength(7);
    expect(links.filter((l) => l.kind === "historical-corridor")).toHaveLength(2);
    expect(links.filter((l) => l.kind === "prototype")).toHaveLength(5);
    expect(minoOmiConnected(links)).toBe(true);
  });

  it("reconciles nodes: anchors on D tiles, Naegi on suggested land", () => {
    const byName = new Map(nodes.map((n) => [n.name, n]));
    expect(byName.get("苗木城")).toEqual({
      name: "苗木城", tile: { x: 69, y: 102 }, tileBasis: "projected-suggested-land",
    });
    expect(byName.get("岐阜城")?.tile).toEqual({ x: 44, y: 106 });
    expect(byName.get("犬山城")?.tile).toEqual({ x: 50, y: 108 });
    // Naegi's straight projection is a river tile; no node sits on one.
    expect(d.terrainRows[103]?.[69]).toBe("R");
    for (const n of nodes) {
      expect(["S", "L", "R"], n.name).not.toContain(d.terrainRows[n.tile.y]?.[n.tile.x]);
    }
  });

  it("never crosses sea/lake or a third castle tile, paths contiguous", () => {
    const nodeTiles = new Set(nodes.map((n) => `${String(n.tile.x)},${String(n.tile.y)}`));
    for (const l of links) {
      const path = l.candidate.pathTiles;
      for (const [i, t] of path.entries()) {
        expect(["S", "L"], `${l.fromName}->${l.toName}`).not.toContain(
          d.terrainRows[t.y]?.[t.x],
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
      // Only Kannonji->Sakamoto detours materially: Lake Biwa lies
      // between them, so the land path rounds its southern shore.
      expect(l.detourRatio).toBeLessThan(l.toName === "坂本城" ? 1.55 : 1.2);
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
    expect(JSON.stringify(terrainDLinks(d, current, nodes))).toBe(JSON.stringify(links));
  });
});

const PINNED: [string, number, number, number, number, number][] = [
  ["岐阜城->大垣城", 7.2, 7, 0, 0, 1],
  ["岐阜城->郡上八幡城", 16.9, 15, 0, 0, 12],
  ["犬山城->苗木城", 22.9, 21, 1, 0, 7],
  ["大垣城->観音寺城", 20.1, 17, 0, 0, 6],
  ["大垣城->小谷城", 13.7, 13, 0, 0, 4],
  ["小谷城->観音寺城", 16.5, 15, 0, 0, 2],
  ["観音寺城->坂本城", 16.1, 13, 1, 0, 2],
];
