import { describe, expect, it } from "vitest";

import terrainLJson from "./data/tile-map-l.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainLData } from "./terrain-l";
import {
  hizenChikugoConnected,
  terrainLLinkRobustness,
  terrainLLinks,
  terrainLNodes,
} from "./terrain-l-roads";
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


  it("stays valid when both endpoints shift by a tile (MAP-143 robustness)", () => {
    const robustness = terrainLLinkRobustness(l, current, nodes);
    expect(robustness).toHaveLength(7);
    for (const r of robustness) {
      expect(r.combinations, r.fromName).toBe(81);
      // Every plausible placement (endpoint not on sea/lake or a
      // third castle) still yields a land path, and no path crosses
      // sea/lake or a third castle tile -- including the three
      // Ariake-coast legs, where shifted endpoints do land on
      // water (implausible > 0) but never force a sea crossing.
      expect(r.pathsFound, r.fromName).toBe(r.combinations - r.implausiblePlacements);
      expect(r.crossings, r.fromName).toBe(0);
    }
    // Six legs stay near-straight under any +-1 placement; the
    // Yanagawa->Hinoe Ariake detour persists (max detour 1.825,
    // min path 34.4t), so it is geography, not endpoint choice:
    // CJ drop/keep/sea-crossing decision stands as in MAP-142.
    for (const r of robustness) {
      if (r.fromName === "柳川城") expect(r.maxDetourRatio).toBeGreaterThan(1.8);
      else expect(r.maxDetourRatio, r.fromName).toBeLessThan(1.23);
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

const ROBUSTNESS_PINNED: [string, number, number, number, number, number, number][] = [
  ["高祖城->獅子ケ城", 0, 10.5, 16.1, 1.131, 0, 1],
  ["古処山城->柳川城", 9, 16.1, 23, 1.195, 2, 2],
  ["獅子ケ城->須古城", 0, 4, 9.7, 1.082, 0, 1],
  ["須古城->柳川城", 9, 8.4, 14.1, 1.223, 1, 0],
  ["須古城->三城城", 9, 10.2, 15.5, 1.152, 0, 0],
  ["三城城->日野江城", 17, 14.9, 20.1, 1.221, 0, 0],
  ["柳川城->日野江城", 17, 34.4, 39.6, 1.825, 1, 0],
];
