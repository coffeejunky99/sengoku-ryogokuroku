import { describe, expect, it } from "vitest";

import { validateCastles, type CastleDataset } from "./castles";
import dataset from "./data/castles-japan.json";

const data = dataset as CastleDataset;

describe("nationwide castle reference data", () => {
  it("passes schema validation", () => {
    expect(validateCastles(data)).toEqual([]);
  });
  it("covers 100+ castles incl. the existing 10 playtest castles", () => {
    expect(data.castles.length).toBeGreaterThanOrEqual(100);
    const names = new Set(data.castles.map((c) => c.name));
    for (const n of ["春日山城", "坂戸城", "海津城", "葛尾城", "深志城", "躑躅ヶ崎館", "箕輪城", "鉢形城", "小田原城"])
      expect(names.has(n), n).toBe(true);
  });
  it("rejects duplicate ids and out-of-range coordinates", () => {
    const first = data.castles[0];
    if (!first) throw new Error("no castles");
    const bad: CastleDataset = { ...data, castles: [first, { ...first, lat: 60 }] };
    const errors = validateCastles(bad);
    expect(errors.some((e) => e.includes("duplicate"))).toBe(true);
    expect(errors.some((e) => e.includes("lat"))).toBe(true);
  });
});
