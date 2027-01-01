import { describe, expect, it } from "vitest";

import terrainMJson from "./data/tile-map-m.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainMData } from "./terrain-m";
import {
  higoBungoConnected,
  terrainMLinks,
  terrainMNodes,
} from "./terrain-m-roads";
import type { TileMapData } from "./tile-map";

const m = terrainMJson as unknown as TerrainMData;
const current = tileMapJson as unknown as TileMapData;
const nodes = terrainMNodes();
const links = terrainMLinks(m, current, nodes);

describe("Higo/Bungo road tile paths on terrain M (MAP-146)", () => {
  it("measures all nine MAP-144 prototype roads", () => {
    expect(links).toHaveLength(9);
    expect(links.filter((x) => x.kind === "prototype")).toHaveLength(9);
    expect(higoBungoConnected(links)).toBe(true);
  });

  it("all nodes sit on M land tiles, river projections via suggested land", () => {
    for (const n of nodes) {
      expect(["S", "L", "R"], n.name).not.toContain(m.terrainRows[n.tile.y]?.[n.tile.x]);
    }
    const suggested = nodes.filter((n) => n.tileBasis === "suggested-land").map((n) => n.name);
    expect(suggested).toEqual(["人吉城", "岡城"]);
  });

  it("never crosses sea/lake or a third castle tile, paths contiguous", () => {
    const nodeTiles = new Set(nodes.map((n) => `${String(n.tile.x)},${String(n.tile.y)}`));
    for (const link of links) {
      const path = link.candidate.pathTiles;
      for (const [idx, t] of path.entries()) {
        expect(["S", "L"], `${link.fromName}->${link.toName}`).not.toContain(
          m.terrainRows[t.y]?.[t.x],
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
    // Eight legs hug the straight line; only the Amakusa leg detours.
    const amakusa = links.find((x) => x.fromName === "日野江城" && x.toName === "志岐城");
    expect(amakusa?.detourRatio).toBeGreaterThan(8.5);
    expect(amakusa?.detourRatio).toBeLessThan(8.8);
    for (const link of links) {
      if (link !== amakusa) expect(link.detourRatio).toBeLessThan(1.09);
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
    expect(JSON.stringify(terrainMLinks(m, current, nodes))).toBe(JSON.stringify(links));
  });
});

const PINNED: [string, number, number, number, number, number][] = [
  ["柳川城->隈本城", 20.1, 17, 0, 0, 0],
  ["隈本城->宇土古城", 6.8, 7, 0, 0, 0],
  // Amakusa detour: a land path exists at this tile scale only by
  // rounding Ariake Bay and the Shimabara/Kumamoto coast (85.5t vs
  // 9.9t straight), duplicating the Yanagawa/Kumamoto/Uto corridor.
  // CJ decision: drop this leg, keep it as a long land road, or
  // model a sea crossing (not modelled here).
  ["日野江城->志岐城", 85.5, 72, 1, 0, 23],
  // Long legs flagged in MAP-144: Uto->Hitoyoshi and Kumamoto->Oka
  // may want intermediate castles (Yatsushiro / Aso directions).
  ["宇土古城->人吉城", 20.7, 20, 0, 3, 10],
  ["人吉城->水俣城", 12.8, 13, 1, 0, 10],
  ["古処山城->角牟礼城", 17.9, 16, 0, 1, 12],
  ["角牟礼城->岡城", 18.3, 16, 0, 0, 13],
  ["岡城->臼杵城", 17.5, 16, 1, 0, 2],
  ["隈本城->岡城", 26.9, 25, 0, 0, 7],
];
