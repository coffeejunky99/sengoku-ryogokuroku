import { describe, expect, it } from "vitest";

import terrainJJson from "./data/tile-map-j.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import type { TerrainJData } from "./terrain-j";
import { suoConnected, terrainJLinks, terrainJNodes } from "./terrain-j-roads";
import type { TileMapData } from "./tile-map";

const j = terrainJJson as unknown as TerrainJData;
const current = tileMapJson as unknown as TileMapData;
const nodes = terrainJNodes();
const links = terrainJLinks(j, current, nodes);

describe("Suo/Nagato/western-Iwami road tile paths on terrain J (MAP-136)", () => {
  it("measures all six MAP-133 roads (2 historical-corridor, 4 prototype)", () => {
    expect(links).toHaveLength(6);
    expect(links.filter((l) => l.kind === "historical-corridor")).toHaveLength(2);
    expect(links.filter((l) => l.kind === "prototype")).toHaveLength(4);
    expect(suoConnected(links)).toBe(true);
  });

  it("reconciles nodes: Kushizaki/Yoshida-Koriyama on suggested land, rest on J land", () => {
    const byName = new Map(nodes.map((n) => [n.name, n]));
    expect(byName.get("櫛崎城")).toEqual({
      name: "櫛崎城", tile: { x: 13, y: 170 }, tileBasis: "projected-suggested-land",
    });
    // Projection tile stays sea in the data; not substituted.
    expect(j.terrainRows[170]?.[14]).toBe("S");
    expect(byName.get("吉田郡山城")).toEqual({
      name: "吉田郡山城", tile: { x: 74, y: 140 }, tileBasis: "projected-suggested-land",
    });
    expect(j.terrainRows[140]?.[75]).toBe("R");
    expect(byName.get("佐東銀山城")?.tile).toEqual({ x: 66, y: 149 });
    expect(byName.get("山吹城")?.tile).toEqual({ x: 65, y: 121 });
    for (const n of nodes) {
      expect(["S", "L", "R"], n.name).not.toContain(j.terrainRows[n.tile.y]?.[n.tile.x]);
    }
  });

  it("never crosses sea/lake or a third castle tile, paths contiguous", () => {
    const nodeTiles = new Set(nodes.map((n) => `${String(n.tile.x)},${String(n.tile.y)}`));
    for (const l of links) {
      const path = l.candidate.pathTiles;
      for (const [idx, t] of path.entries()) {
        expect(["S", "L"], `${l.fromName}->${l.toName}`).not.toContain(
          j.terrainRows[t.y]?.[t.x],
        );
        if (idx > 0 && idx < path.length - 1) {
          expect(nodeTiles.has(`${String(t.x)},${String(t.y)}`)).toBe(false);
        }
        const prev = path[idx - 1];
        if (prev) {
          expect(Math.max(Math.abs(t.x - prev.x), Math.abs(t.y - prev.y))).toBe(1);
        }
      }
      // Max measured ~1.09 (Sato-Kanayama->Wakayama Sanyodo leg);
      // all others <1.09.
      expect(l.detourRatio).toBeGreaterThanOrEqual(1);
      expect(l.detourRatio).toBeLessThan(1.1);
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
    expect(JSON.stringify(terrainJLinks(j, current, nodes))).toBe(JSON.stringify(links));
  });
});

const PINNED: [string, number, number, number, number, number][] = [
  ["佐東銀山城->若山城", 33.2, 28, 0, 0, 22],
  ["若山城->高嶺城", 10.7, 10, 0, 0, 8],
  ["高嶺城->櫛崎城", 21.7, 19, 0, 0, 4],
  ["高嶺城->津和野城", 16.6, 13, 0, 0, 13],
  ["津和野城->七尾城", 10.2, 10, 0, 0, 5],
  ["七尾城->山吹城", 29.6, 24, 1, 0, 7],
];
