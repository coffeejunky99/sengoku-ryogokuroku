import { describe, expect, it } from "vitest";

import terrainLJson from "./data/tile-map-l.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainLData } from "./terrain-l";
import { hizenChikugoConnected, terrainLLinks, terrainLNodes } from "./terrain-l-roads";
import type { TileMapData } from "./tile-map";

const l = terrainLJson as unknown as TerrainLData;
const current = tileMapJson as unknown as TileMapData;
const nodes = terrainLNodes();
const links = terrainLLinks(l, current, nodes);

describe("Hizen/Chikugo road tile paths on terrain L (MAP-142)", () => {
  it("measures all seven MAP-140 prototype roads", () => {
    expect(links).toHaveLength(7);
    expect(links.filter((x) => x.kind === "prototype")).toHaveLength(7);
    expect(hizenChikugoConnected(links)).toBe(true);
  });

  it("all nodes sit on L land tiles", () => {
    for (const n of nodes) {
      expect(["S", "L", "R"], n.name).not.toContain(l.terrainRows[n.tile.y]?.[n.tile.x]);
    }
  });

  it("never crosses sea/lake or a third castle tile, paths contiguous", () => {
    const nodeTiles = new Set(nodes.map((n) => `${String(n.tile.x)},${String(n.tile.y)}`));
    for (const link of links) {
      const path = link.candidate.pathTiles;
      for (const [idx, t] of path.entries()) {
        expect(["S", "L"], `${link.fromName}->${link.toName}`).not.toContain(
          l.terrainRows[t.y]?.[t.x],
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
    // Six legs hug the straight line; only the Ariake leg detours.
    const ariake = links.find((x) => x.fromName === "柳川城" && x.toName === "日野江城");
    expect(ariake?.detourRatio).toBeGreaterThan(1.6);
    expect(ariake?.detourRatio).toBeLessThan(1.65);
    for (const link of links) {
      if (link !== ariake) expect(link.detourRatio).toBeLessThan(1.13);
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
    expect(JSON.stringify(terrainLLinks(l, current, nodes))).toBe(JSON.stringify(links));
  });
});

const PINNED: [string, number, number, number, number, number][] = [
  ["高祖城->獅子ケ城", 13.3, 11, 0, 0, 10],
  ["古処山城->柳川城", 19, 15, 1, 1, 2],
  ["獅子ケ城->須古城", 6.8, 7, 0, 0, 4],
  ["須古城->柳川城", 11.2, 11, 1, 0, 0],
  ["須古城->三城城", 13.1, 12, 0, 0, 6],
  ["三城城->日野江城", 17.3, 15, 0, 0, 7],
  // Ariake detour: land path rounds the bay head westward and
  // largely duplicates the Suko/Sanjo corridor (36.8t vs 22.6t
  // straight). CJ decision: drop this leg, keep it as a long land
  // road, or model a sea crossing (not modelled here).
  ["柳川城->日野江城", 36.8, 32, 1, 0, 12],
];
