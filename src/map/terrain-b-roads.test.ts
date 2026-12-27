import { describe, expect, it } from "vitest";

import type { CastleDataset } from "./castles";
import castlesJson from "./data/castles-japan.json";
import terrainBJson from "./data/tile-map-b.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import { planStage1Expansion, type MapProjection } from "./expansion";
import type { TerrainBData } from "./terrain-b";
import {
  targetsConnected,
  terrainBLinkRobustness,
  terrainBLinks,
  terrainBNodes,
} from "./terrain-b-roads";
import type { TileMapData } from "./tile-map";

const b = terrainBJson as unknown as TerrainBData;
const current = tileMapJson as unknown as TileMapData & { projection: MapProjection };
const plan = planStage1Expansion(
  (castlesJson as CastleDataset).castles,
  current,
  current.projection,
);
const stage1 = plan
  .filter((c) => !c.existing)
  .map((c) => ({
    id: c.castleId,
    name: c.name,
    tile: c.suggestedTile ? { x: c.suggestedTile.x, y: c.suggestedTile.y } : c.tile,
  }));
const nodes = terrainBNodes(b, current, stage1);
const links = terrainBLinks(b, current, nodes);
const byPair = new Map(links.map((l) => [`${l.fromName}->${l.toName}`, l]));

describe("terrain B road-connection candidates (CJ 2026-12-28 07:15 next check)", () => {
  it("measures all four recommended corridor links and four alternatives", () => {
    expect(links).toHaveLength(8);
    expect(links.filter((l) => l.recommended)).toHaveLength(4);
    for (const l of links.filter((x) => x.recommended)) {
      expect(l.corridor, l.fromName).not.toBeNull();
      expect(l.sourceUrl, l.fromName).toMatch(/^https?:\/\//);
    }
    for (const l of links.filter((x) => !x.recommended)) {
      expect(l.corridor, l.fromName).toBeNull();
    }
  });

  it("connects every target castle into the existing/stage-1 network", () => {
    expect(targetsConnected(links)).toBe(true);
  });

  it("never crosses sea/lake or a third castle tile, and paths are contiguous", () => {
    const nodeTiles = new Set(nodes.map((n) => `${String(n.tile.x)},${String(n.tile.y)}`));
    for (const l of links) {
      const path = l.candidate.pathTiles;
      for (const [i, t] of path.entries()) {
        expect(["S", "L"], `${l.fromName}->${l.toName}`).not.toContain(
          b.terrainRows[t.y]?.[t.x],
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
      expect(l.detourRatio).toBeLessThan(1.2);
    }
  });

  it("pins the measured corridor lengths (drawing effort, not march rules)", () => {
    const summary = links.map((l) => [
      `${l.fromName}->${l.toName}`,
      Math.round(l.candidate.pathLengthTiles * 10) / 10,
      l.candidate.newRoadTiles,
      l.candidate.riverTiles,
      l.candidate.mountainTiles,
    ]);
    expect(summary).toEqual([
      ["会津若松城（黒川城）->二本松城", 19.7, 19, 0, 0],
      ["二本松城->宇都宮城", 52.9, 46, 0, 0],
      ["水戸城->土浦城", 17.1, 14, 0, 0],
      ["土浦城->江戸城", 25, 21, 1, 0],
      ["水戸城->宇都宮城", 25.1, 22, 0, 0],
      ["土浦城->結城城", 15.1, 12, 0, 0],
      ["二本松城->水戸城", 55.5, 54, 0, 0],
      ["会津若松城（黒川城）->坂戸城", 45.5, 38, 1, 2],
    ]);
    // The recommended chain is the only one of these with a named
    // corridor for every hop; the Mito-Utsunomiya alternative is
    // shorter than Mito-Tsuchiura-Edo but basis-unconfirmed.
    expect(byPair.get("水戸城->宇都宮城")?.candidate.pathLengthTiles).toBeLessThan(
      (byPair.get("水戸城->土浦城")?.candidate.pathLengthTiles ?? 0) +
        (byPair.get("土浦城->江戸城")?.candidate.pathLengthTiles ?? 0),
    );
  });

  it("is deterministic", () => {
    expect(JSON.stringify(terrainBLinks(b, current, nodes))).toBe(JSON.stringify(links));
  });

  it("stays valid when both endpoints shift by a tile (CJ placed-tile re-measurement)", () => {
    const robustness = terrainBLinkRobustness(b, current, nodes);
    expect(robustness).toHaveLength(4);
    for (const r of robustness) {
      expect(r.combinations, r.fromName).toBe(81);
      // Every plausible placement (endpoint not on sea/lake or a
      // third castle) still yields a land path, and no path crosses
      // sea/lake or a third castle tile.
      expect(r.pathsFound, r.fromName).toBe(r.combinations - r.implausiblePlacements);
      expect(r.crossings, r.fromName).toBe(0);
      expect(r.maxDetourRatio, r.fromName).toBeLessThan(1.2);
    }
    // Pinned ranges: endpoint placement uncertainty moves each
    // corridor by at most ~3 tiles and never forces a sea/lake or
    // third-castle crossing.
    const summary = robustness.map((r) => [
      `${r.fromName}->${r.toName}`,
      r.implausiblePlacements,
      Math.round(r.minPathTiles * 10) / 10,
      Math.round(r.maxPathTiles * 10) / 10,
      Math.round(r.maxDetourRatio * 1000) / 1000,
      r.maxRiverTiles,
      r.maxMountainTiles,
    ]);
    expect(summary).toEqual([
      ["会津若松城（黒川城）->二本松城", 0, 16.8, 22.5, 1.121, 1, 1],
      ["二本松城->宇都宮城", 0, 50, 55.7, 1.095, 1, 0],
      ["水戸城->土浦城", 0, 14.3, 20, 1.077, 1, 0],
      ["土浦城->江戸城", 0, 21.8, 27.8, 1.138, 2, 0],
    ]);
  });
});
