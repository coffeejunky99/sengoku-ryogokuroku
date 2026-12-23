import { describe, expect, it } from "vitest";

import mapJson from "./data/tile-map.v3.json";
import { castleLabelSide, pickCastleAt, validateTileMap, type TileMapData } from "./tile-map";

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

describe("pickCastleAt (nearest-castle tap resolution)", () => {
  const data = mapJson as unknown as TileMapData;
  const byId = new Map(data.castles.map((c) => [c.id, c]));
  // Wide-zoom hit half-extent: hitSizeForZoom(0.21) / 2 ~= 114 logical px, so
  // Kaizu (344,712) and Katsurao (360,792) hit squares overlap heavily.
  const half = 114;
  it("tapping Kaizu centre picks Kaizu, not Katsurao (CJ reproduction 2026-12-23)", () => {
    const kaizu = byId.get("castle_kaizu");
    expect(kaizu).toBeDefined();
    if (kaizu) expect(pickCastleAt(data.castles, kaizu.position.x, kaizu.position.y, half)).toBe("castle_kaizu");
  });
  it("tapping Katsurao centre picks Katsurao", () => {
    const katsurao = byId.get("castle_katsurao");
    expect(katsurao).toBeDefined();
    if (katsurao)
      expect(pickCastleAt(data.castles, katsurao.position.x, katsurao.position.y, half)).toBe("castle_katsurao");
  });
  it("every castle centre picks itself at wide zoom", () => {
    for (const c of data.castles) expect(pickCastleAt(data.castles, c.position.x, c.position.y, half)).toBe(c.id);
  });
  it("exact midpoint tie breaks deterministically by castle id", () => {
    // Midpoint of Kaizu/Katsurao is equidistant; castle_kaizu < castle_katsurao.
    expect(pickCastleAt(data.castles, 352, 752, half)).toBe("castle_kaizu");
  });
  it("returns undefined outside every hit square", () => {
    expect(pickCastleAt(data.castles, 8, 8, half)).toBeUndefined();
    expect(pickCastleAt(data.castles, 1500, 1800, half)).toBeUndefined();
  });
});

describe("castleLabelSide (wide-zoom label collision avoidance)", () => {
  const data = mapJson as unknown as TileMapData;
  it("separates the close Kaizu/Katsurao pair vertically", () => {
    expect(castleLabelSide(data.castles, "castle_kaizu")).toBe("above");
    expect(castleLabelSide(data.castles, "castle_katsurao")).toBe("below");
  });
  it("separates Hachigata/Matsuyama", () => {
    expect(castleLabelSide(data.castles, "castle_hachigata")).toBe("above");
    expect(castleLabelSide(data.castles, "castle_matsuyama")).toBe("below");
  });
  it("isolated castles keep the label below; unknown id defaults below", () => {
    expect(castleLabelSide(data.castles, "castle_odawara")).toBe("below");
    expect(castleLabelSide(data.castles, "castle_missing")).toBe("below");
  });
});
