import { describe, expect, it } from "vitest";

import terrainNJson from "./data/tile-map-n.v1.json";
import tileMapJson from "./data/tile-map.v3.json";
import { SATSUMA_HYUGA_CANDIDATES } from "./expansion-satsuma-hyuga";
import type { TerrainNData } from "./terrain-n";
import { HITOYOSHI_PLACEMENTS, hitoyoshiPlacementLegs } from "./terrain-n-roads";
import type { TileMapData } from "./tile-map";

const n = terrainNJson as unknown as TerrainNData;
const current = tileMapJson as unknown as TileMapData;
const legs = hitoyoshiPlacementLegs(n, current);

describe("Hitoyoshi placement comparison + era corrections (MAP-151)", () => {
  it("both placements are land tiles, projection stays river", () => {
    expect(n.terrainRows[247]?.[46]).toBe("R");
    for (const t of Object.values(HITOYOSHI_PLACEMENTS)) {
      expect(["S", "L", "R"]).not.toContain(n.terrainRows[t.y]?.[t.x]);
    }
  });

  it("pins north-bank vs south-bank legs (drawing effort)", () => {
    const summary = legs.map((l) => [
      l.placement,
      l.toName,
      Math.round(l.candidate.pathLengthTiles * 10) / 10,
      l.candidate.riverTiles,
      l.candidate.mountainTiles,
      l.forestTiles,
    ]);
    expect(summary).toEqual([
      ["northBank", "大口城", 10.7, 1, 0, 5],
      ["northBank", "水俣城", 12.8, 1, 0, 10],
      ["northBank", "宇土古城", 20.7, 0, 3, 10],
      ["southBank", "大口城", 7.1, 0, 0, 5],
      ["southBank", "水俣城", 12.4, 0, 0, 13],
      ["southBank", "宇土古城", 25.9, 1, 1, 16],
    ]);
    // South bank (historically correct side) wins the Okuchi and
    // Minamata legs with no river crossing; it loses the long
    // northward Uto leg. Adoption is CJ's call.
    const south = legs.filter((l) => l.placement === "southBank");
    expect(south.find((l) => l.toName === "大口城")?.detourRatio).toBeLessThan(1.01);
  });

  it("era corrections: Obi final handover 1568, Kouyama fits 1561", () => {
    const byId = new Map(SATSUMA_HYUGA_CANDIDATES.map((c) => [c.castleId, c]));
    expect(byId.get("obi-jo")?.eraHouse).toContain("1568年最終譲渡");
    expect(byId.get("obi-jo")?.note).toContain("同年末に奪還");
    expect(byId.get("shibushi-jo")?.eraHouse).toContain("1562年に肝付氏が奪取");
    expect(byId.get("kouyama-jo-osumi")?.eraVerdict).toBe("fits");
    expect(byId.get("kouyama-jo-osumi")?.eraHouse).toContain("兼続");
    for (const c of SATSUMA_HYUGA_CANDIDATES) expect(c.kamon).toBeNull();
  });
});
