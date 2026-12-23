import { describe, expect, it } from "vitest";

import type { CastleDataset } from "./castles";
import castleData from "./data/castles-japan.json";
import warlordData from "./data/warlords-japan.json";
import { validateWarlords, type WarlordDataset } from "./warlords";

const castles = castleData as CastleDataset;
const data = warlordData as WarlordDataset;

describe("warlord / family reference data", () => {
  it("passes validation with castle cross-references", () => {
    const castleIds = new Set(castles.castles.map((c) => c.id));
    expect(validateWarlords(data, castleIds)).toEqual([]);
  });
  it("covers 300 warlords and 180 families with status evidence", () => {
    expect(data.warlords.length).toBeGreaterThanOrEqual(300);
    expect(data.families.length).toBeGreaterThanOrEqual(180);
    for (const w of data.warlords) {
      expect(w.statusEvidence.leadership.evidence.length).toBeGreaterThan(0);
      expect(w.statusEvidence.weaknesses.length).toBeGreaterThan(0);
    }
  });
});
