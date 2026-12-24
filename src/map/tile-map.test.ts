import { describe, expect, it } from "vitest";

import mapJson from "./data/tile-map.v3.json";
import { ROAD_COLOR, SELECTION_RING_RADIUS, TERRAIN_COLORS, castleLabelSide, clanLegendEntries, captureTapDown, pickCastleAt, releaseTap, selectionRingScale, TapGuard, TapTracker, terrainLegendEntries, validateTileMap, type TileMapData } from "./tile-map";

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

describe("selectionRingScale (selected-castle ring stays readable)", () => {
  it("keeps ~34px on-screen radius at wide and close zoom", () => {
    // wide: zoom 0.25, marker counter-scale 2 -> ring 44*scale*2*0.25 = 34
    expect(SELECTION_RING_RADIUS * selectionRingScale(0.25, 2) * 2 * 0.25).toBeCloseTo(34, 5);
    // close: zoom 1.5, marker scale 1 -> 44*scale*1.5 = 34
    expect(SELECTION_RING_RADIUS * selectionRingScale(1.5, 1) * 1.5).toBeCloseTo(34, 5);
  });
  it("clamps at extremes instead of vanishing or swallowing neighbours", () => {
    expect(selectionRingScale(0.05, 2.2)).toBe(2);
    expect(selectionRingScale(3, 1)).toBe(0.35);
    expect(selectionRingScale(0, 0)).toBe(2);
  });
});

describe("TapGuard (consecutive castle taps, CJ reproduction 2026-12-23)", () => {
  it("second tap with the SAME pointer id resolves after a new pointerdown", () => {
    const g = new TapGuard();
    g.onPointerDown(); expect(g.tryResolve(1)).toBe(true);  // tap Kaizu
    g.onPointerDown(); expect(g.tryResolve(1)).toBe(true);  // tap Katsurao (mouse reuses id)
    g.onPointerDown(); expect(g.tryResolve(1)).toBe(true);  // and back to Kaizu
  });
  it("duplicate pointerup from overlapping hit squares resolves only once", () => {
    const g = new TapGuard();
    g.onPointerDown();
    expect(g.tryResolve(7)).toBe(true);
    expect(g.tryResolve(7)).toBe(false);
  });
});

describe("canvas-only tap capture (CJ reproduction 2026-12-24 07:15)", () => {
  // Opening the legend (HTML button above the canvas) after rotation
  // re-selected Kasugayama: the HTML click reached the castle hit square.
  it("HTML overlay down/up never resolves as a castle tap", () => {
    expect(captureTapDown(1, 44, 36, false)).toBeUndefined();
    expect(releaseTap(undefined, 1, 44, 36, false, 12)).toBe(false);
    // Down on the button, up over the canvas: still not a tap.
    expect(releaseTap(captureTapDown(1, 44, 36, false), 1, 44, 36, true, 12)).toBe(false);
  });
  it("canvas down released over an HTML control does not select", () => {
    const down = captureTapDown(1, 100, 100, true);
    expect(releaseTap(down, 1, 100, 100, false, 12)).toBe(false);
  });
  it("canvas tap within slop resolves; drag and other pointer do not", () => {
    const down = captureTapDown(1, 100, 100, true);
    expect(releaseTap(down, 1, 105, 103, true, 12)).toBe(true);
    expect(releaseTap(down, 1, 140, 100, true, 12)).toBe(false);
    expect(releaseTap(down, 2, 100, 100, true, 12)).toBe(false);
  });
});

describe("TapTracker scene-level taps (CJ diagnostics 2026-12-25 07:15)", () => {
  // Container hit delivery dropped the 2nd touch tap at 568x320 fit zoom
  // while scene events arrived correctly; selection now tracks scene taps.
  it("consecutive taps with the same pointer id each resolve (Kaizu -> Katsurao -> Kaizu)", () => {
    const t = new TapTracker();
    t.pointerDown(1, 48, 123, true); expect(t.pointerUp(1, 48, 123, true, 12)).toBe(true);
    t.pointerDown(1, 62, 137, true); expect(t.pointerUp(1, 62, 137, true, 12)).toBe(true);
    t.pointerDown(1, 48, 123, true); expect(t.pointerUp(1, 48, 123, true, 12)).toBe(true);
  });
  it("HTML overlay down/up and drags never resolve", () => {
    const t = new TapTracker();
    t.pointerDown(1, 44, 36, false); expect(t.pointerUp(1, 44, 36, true, 12)).toBe(false);
    t.pointerDown(1, 100, 100, true); expect(t.pointerUp(1, 100, 100, false, 12)).toBe(false);
    t.pointerDown(1, 100, 100, true); expect(t.pointerUp(1, 140, 100, true, 12)).toBe(false);
  });
  it("pinch (second pointer) cancels the tap until all pointers lift", () => {
    const t = new TapTracker();
    t.pointerDown(1, 100, 100, true);
    t.pointerDown(2, 160, 100, true);
    expect(t.pointerUp(2, 165, 100, true, 12)).toBe(false);
    expect(t.pointerUp(1, 100, 100, true, 12)).toBe(false);
    // After all lift, a fresh single tap resolves again.
    t.pointerDown(1, 100, 100, true); expect(t.pointerUp(1, 100, 100, true, 12)).toBe(true);
  });
  it("release without a captured down does not resolve", () => {
    const t = new TapTracker();
    expect(t.pointerUp(1, 100, 100, true, 12)).toBe(false);
    t.pointerDown(1, 100, 100, true);
    expect(t.pointerUp(2, 100, 100, true, 12)).toBe(false);
  });
});

describe("legend entries (standalone demo fallback)", () => {
  const data = mapJson as unknown as TileMapData;
  it("terrain legend is the 6 swatches the renderer draws, colours in sync", () => {
    const entries = terrainLegendEntries();
    expect(entries.map(e => e.label)).toEqual(["平地", "山地", "森林", "河川／湖", "海", "街道"]);
    const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
    expect(entries.map(e => e.colorCss)).toEqual([
      hex(TERRAIN_COLORS["."]), hex(TERRAIN_COLORS.M), hex(TERRAIN_COLORS.F),
      hex(TERRAIN_COLORS.R), hex(TERRAIN_COLORS.S), hex(ROAD_COLOR),
    ]);
    // River and lake share a colour, so one combined swatch is honest.
    expect(TERRAIN_COLORS.R).toBe(TERRAIN_COLORS.L);
  });
  it("clan legend covers the 4 clans with symbol notes, not colour alone", () => {
    const entries = clanLegendEntries(data);
    expect(entries).toHaveLength(4);
    expect(entries.map(e => e.label)).toEqual(data.clans.map(c => c.name));
    for (const e of entries) {
      expect(e.colorCss).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(e.note).toBeTruthy();
    }
  });
});
