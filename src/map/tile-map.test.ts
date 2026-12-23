import { describe, expect, it } from "vitest";

import mapJson from "./data/tile-map.v3.json";
import { validateTileMap, type TileMapData } from "./tile-map";

describe("AK tile map data (v3, real terrain)", () => {
  const data = mapJson as unknown as TileMapData;
  it("validates with no errors", () => {
    expect(validateTileMap(data)).toEqual([]);
  });
  it("covers 10 castles, 4 clans, 13 routes", () => {
    expect(data.castles).toHaveLength(10);
    expect(data.clans).toHaveLength(4);
    expect(data.routes).toHaveLength(13);
  });
});
