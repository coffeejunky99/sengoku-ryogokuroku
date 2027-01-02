import { describe, expect, it } from "vitest";

import terrainNJson from "./data/tile-map-n.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainNData } from "./terrain-n";
import {
  satsumaHyugaConnected,
  terrainNLinks,
  terrainNNodes,
} from "./terrain-n-roads";
import type { TileMapData } from "./tile-map";

const n = terrainNJson as unknown as TerrainNData;
const current = tileMapJson as unknown as TileMapData;
const nodes = terrainNNodes();
const links = terrainNLinks(n, current, nodes);

describe("Satsuma/Hyuga/Osumi road tile paths on terrain N (MAP-150)", () => {
  it("measures all twelve MAP-148 prototype roads", () => {
    expect(links).toHaveLength(12);
    expect(links.filter((x) => x.kind === "prototype")).toHaveLength(12);
    expect(satsumaHyugaConnected(links)).toBe(true);
  });

  it("all nodes sit on N land tiles, river projections via suggested land", () => {
    for (const node of nodes) {
      expect(["S", "L", "R"], node.name).not.toContain(
        n.terrainRows[node.tile.y]?.[node.tile.x],
      );
    }
    const suggested = nodes
      .filter((node) => node.tileBasis === "suggested-land")
      .map((node) => node.name);
    expect(suggested).toEqual(["都之城", "人吉城"]);
  });

  it("never crosses sea/lake or a third castle tile, paths contiguous", () => {
    const nodeTiles = new Set(nodes.map((node) => `${String(node.tile.x)},${String(node.tile.y)}`));
    for (const link of links) {
      const path = link.candidate.pathTiles;
      for (const [idx, t] of path.entries()) {
        expect(["S", "L"], `${link.fromName}->${link.toName}`).not.toContain(
          n.terrainRows[t.y]?.[t.x],
        );
        if (idx > 0 && idx < path.length - 1) {
          expect(nodeTiles.has(`${String(t.x)},${String(t.y)}`)).toBe(false);
        }
        const prev = path[idx - 1];
        if (prev) {
          expect(Math.max(Math.abs(t.x - prev.x), Math.abs(t.y - prev.y))).toBe(1);
        }
      }
      expect(link.detourRatio).toBeGreaterThanOrEqual(1);
    }
    // Every leg hugs the straight line, including Kouyama->Uchi,
    // whose land path rounds the head of Kagoshima Bay without a
    // sea crossing at this tile scale.
    for (const link of links) {
      expect(link.detourRatio, `${link.fromName}->${link.toName}`).toBeLessThan(1.2);
    }
  });

  it("pins measured lengths and crossings (drawing effort, not march rules)", () => {
    const summary = links.map((link) => [
      `${link.fromName}->${link.toName}`,
      Math.round(link.candidate.pathLengthTiles * 10) / 10,
      link.candidate.pathTiles.length,
      link.candidate.riverTiles,
      link.candidate.mountainTiles,
      link.forestTiles,
    ]);
    expect(summary).toEqual(PINNED);
  });

  it("is deterministic", () => {
    expect(JSON.stringify(terrainNLinks(n, current, nodes))).toBe(JSON.stringify(links));
  });
});

const PINNED: [string, number, number, number, number, number][] = [
  // Long Hyuga legs flagged in MAP-148: Usuki->Matsuo and
  // Matsuo->Sadowara may want intermediate castles (CJ decision).
  ["臼杵城->松尾城", 25.5, 24, 0, 0, 19],
  ["松尾城->佐土原城", 26.9, 25, 1, 0, 6],
  ["佐土原城->飫肥城", 19.2, 19, 1, 0, 7],
  ["飫肥城->都之城", 13.7, 13, 1, 0, 6],
  ["都之城->志布志城", 12.1, 11, 0, 0, 0],
  ["志布志城->高山城", 10.1, 9, 0, 0, 1],
  // Kagoshima Bay leg: land path rounds the head of the bay
  // (22.0t vs ~19.4t straight, mountain 1), no sea crossing.
  ["高山城->内城", 22, 18, 0, 1, 11],
  ["内城->知覧城", 11.7, 11, 0, 0, 4],
  ["内城->清色城", 11.1, 10, 0, 0, 3],
  ["清色城->大口城", 13.9, 12, 1, 0, 1],
  ["大口城->水俣城", 9.5, 8, 0, 0, 5],
  ["人吉城->大口城", 10.7, 10, 1, 0, 5],
];
