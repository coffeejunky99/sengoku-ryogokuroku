import { describe, expect, it } from "vitest";

import {
  KINKI_CANDIDATES,
  KINKI_ROADS,
  KINKI_TERRAIN_EXTENSION,
  checkKinkiPlan,
} from "./expansion-kinki";

describe("Kinki next-region candidates (MAP-118)", () => {
  it("has 5-10 candidates, all with sources and no guessed kamon", () => {
    expect(KINKI_CANDIDATES.length).toBeGreaterThanOrEqual(5);
    expect(KINKI_CANDIDATES.length).toBeLessThanOrEqual(10);
    for (const c of KINKI_CANDIDATES) {
      expect(c.sources.length).toBeGreaterThan(0);
      expect(c.kamon).toBeNull();
    }
  });

  it("excludes era-unsuitable and too-close castles", () => {
    const names = KINKI_CANDIDATES.map((c) => c.name);
    for (const excluded of [
      "安土城",
      "大坂城",
      "伏見城",
      "松阪城",
      "伊賀上野城",
      "和歌山城",
      "二条城",
      "旧二条城",
      "信貴山城",
      "筒井城",
    ]) {
      expect(names).not.toContain(excluded);
    }
  });

  it("tiles match straight projection into the extended grid", () => {
    const ext = KINKI_TERRAIN_EXTENSION;
    const dx = (ext.lon1 - ext.lon0) / ext.columns;
    const dy = (ext.lat1 - ext.lat0) / ext.rows;
    expect(dx).toBeCloseTo(0.028125, 9);
    expect(dy).toBeCloseTo((37.87413793103448 - 34.95) / 128, 9);
    for (const c of KINKI_CANDIDATES) {
      expect(c.tile.x).toBe(Math.floor((c.lon - ext.lon0) / dx));
      expect(c.tile.y).toBe(Math.floor((ext.lat1 - c.lat) / dy));
    }
  });

  it("plan is structurally sound and connected to existing anchors", () => {
    expect(checkKinkiPlan()).toEqual({
      duplicateTiles: [],
      tooClosePairs: [],
      edgeViolations: [],
      disconnected: [],
    });
  });

  it("distinguishes historical corridors from prototype roads", () => {
    expect(KINKI_ROADS.some((r) => r.kind === "historical-corridor")).toBe(true);
    for (const r of KINKI_ROADS.filter((x) => x.kind === "prototype")) {
      expect(r.note).toContain("史実街道とは主張しない");
    }
  });
});
