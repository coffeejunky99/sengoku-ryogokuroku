import { describe, expect, it } from "vitest";

import terrainFJson from "./data/tile-map-f.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainFData } from "./terrain-f";
import { harimaConnected, terrainFLinks, terrainFNodes } from "./terrain-f-roads";
import type { TileMapData } from "./tile-map";

const f = terrainFJson as unknown as TerrainFData;
const current = tileMapJson as unknown as TileMapData;
const nodes = terrainFNodes();
const links = terrainFLinks(f, current, nodes);

describe("Harima road tile paths on terrain F (MAP-123)", () => {
  it("measures all nine MAP-121 roads (3 historical-corridor, 6 prototype)", () => {
    expect(links).toHaveLength(9);
    expect(links.filter((l) => l.kind === "historical-corridor")).toHaveLength(3);
    expect(links.filter((l) => l.kind === "prototype")).toHaveLength(6);
    expect(harimaConnected(links)).toBe(true);
  });

  it("reconciles nodes: candidates and anchors on F land tiles", () => {
    const byName = new Map(nodes.map((n) => [n.name, n]));
    expect(byName.get("姫路城")?.tile).toEqual({ x: 18, y: 132 });
    expect(byName.get("勝龍寺城")).toEqual({
      name: "勝龍寺城", tile: { x: 53, y: 129 }, tileBasis: "anchor",
    });
    for (const n of nodes) {
      expect(["S", "L", "R"], n.name).not.toContain(f.terrainRows[n.tile.y]?.[n.tile.x]);
    }
  });

  it("never crosses sea/lake or a third castle tile, paths contiguous", () => {
    const nodeTiles = new Set(nodes.map((n) => `${String(n.tile.x)},${String(n.tile.y)}`));
    for (const l of links) {
      const path = l.candidate.pathTiles;
      for (const [i, t] of path.entries()) {
        expect(["S", "L"], `${l.fromName}->${l.toName}`).not.toContain(
          f.terrainRows[t.y]?.[t.x],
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
      // straight line (max measured ~1.09, Itami->Hanakuma and
      // Takaya->Kishiwada along the bay).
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
    expect(JSON.stringify(terrainFLinks(f, current, nodes))).toBe(JSON.stringify(links));
  });
});

const PINNED: [string, number, number, number, number, number][] = [
  ["勝龍寺城->伊丹城", 11.5, 10, 0, 0, 3],
  ["飯盛城->伊丹城", 8.8, 9, 0, 0, 1],
  ["伊丹城->花隈城", 10.7, 10, 0, 0, 0],
  ["花隈城->三木城", 9.1, 8, 0, 0, 1],
  ["三木城->姫路城", 10.8, 11, 0, 0, 0],
  ["伊丹城->八上城", 14.5, 13, 0, 0, 7],
  ["八上城->黒井城", 8.1, 7, 0, 0, 5],
  ["黒井城->姫路城", 21.8, 17, 0, 0, 7],
  ["高屋城->岸和田城", 10.7, 10, 0, 0, 0],
];
