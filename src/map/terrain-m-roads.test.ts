import { describe, expect, it } from "vitest";

import terrainMJson from "./data/tile-map-m.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainMData } from "./terrain-m";
import {
  higoBungoConnected,
  terrainMLinkRobustness,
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

  it("roads survive +-1 tile endpoint shifts (MAP-147)", () => {
    const robustness = terrainMLinkRobustness(m, current, nodes);
    expect(robustness).toHaveLength(9);
    for (const r of robustness) {
      expect(r.combinations, r.fromName).toBe(81);
      // Every plausible placement (endpoint not on sea/lake or a
      // third castle) still yields a land path, and no path crosses
      // sea/lake or a third castle tile.
      expect(r.pathsFound, r.fromName).toBe(r.combinations - r.implausiblePlacements);
      expect(r.crossings, r.fromName).toBe(0);
    }
    // Eight legs stay near-straight under any +-1 placement (max
    // detour 1.173). The Hinoe->Shiki Amakusa detour persists under
    // every plausible placement (min path 83.1t, max detour 12.208
    // when endpoints shift toward each other across the strait), so
    // it is geography, not endpoint choice: CJ drop/keep/sea-crossing
    // decision stands as in MAP-146. Its coastal endpoints also have
    // the most implausible water placements (41 of 81).
    for (const r of robustness) {
      if (r.fromName === "日野江城") {
        expect(r.implausiblePlacements).toBe(41);
        expect(r.minPathTiles).toBeGreaterThan(83);
        expect(r.maxDetourRatio).toBeGreaterThan(12);
      } else {
        expect(r.maxDetourRatio, r.fromName).toBeLessThan(1.18);
      }
    }
    const summary = robustness.map((r) => [
      `${r.fromName}->${r.toName}`,
      r.implausiblePlacements,
      Math.round(r.minPathTiles * 10) / 10,
      Math.round(r.maxPathTiles * 10) / 10,
      Math.round(r.maxDetourRatio * 1000) / 1000,
      r.maxRiverTiles,
      r.maxMountainTiles,
    ]);
    expect(summary).toEqual(ROBUSTNESS_PINNED);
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

const ROBUSTNESS_PINNED: [string, number, number, number, number, number, number][] = [
  ["柳川城->隈本城", 9, 17.1, 23, 1.121, 1, 0],
  ["隈本城->宇土古城", 0, 4, 9.7, 1.082, 0, 0],
  ["日野江城->志岐城", 41, 83.1, 86.9, 12.208, 1, 0],
  ["宇土古城->人吉城", 0, 18.2, 23.5, 1.116, 1, 3],
  ["人吉城->水俣城", 0, 10.4, 15.7, 1.137, 2, 0],
  ["古処山城->角牟礼城", 0, 15.1, 20.7, 1.082, 0, 2],
  ["角牟礼城->岡城", 0, 15.5, 21.1, 1.146, 1, 0],
  ["岡城->臼杵城", 9, 14.7, 19.9, 1.173, 1, 0],
  ["隈本城->岡城", 0, 24.1, 29.7, 1.109, 1, 0],
];
