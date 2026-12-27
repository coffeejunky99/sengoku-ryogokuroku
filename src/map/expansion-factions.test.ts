import { describe, expect, it } from "vitest";

import {
  EXISTING_CLAN_COLORS,
  INDEPENDENT_FACTION_CANDIDATES,
  MAP_SURFACE_COLORS,
  NEXT_FACTION_CANDIDATES,
  blendHex,
  deltaE76,
  whiteContrast,
  type FactionDisplayCandidate,
} from "./expansion-factions";
import { STAGE1_ERA_VERIFICATIONS } from "./expansion-readiness";

function candidate(castleId: string): FactionDisplayCandidate {
  const found = INDEPENDENT_FACTION_CANDIDATES.find((c) => c.castleId === castleId);
  if (!found) throw new Error(`missing candidate ${castleId}`);
  return found;
}

describe("independent-faction display candidates (Utsunomiya/Yuki/Oshi)", () => {
  it("covers exactly the three castles CJ held for a faction decision, with confirmed kamon", () => {
    expect(INDEPENDENT_FACTION_CANDIDATES.map((c) => c.castleId).sort()).toEqual(
      ["oshi-jo", "utsunomiya-jo", "yuki-jo"].sort(),
    );
    for (const c of INDEPENDENT_FACTION_CANDIDATES) {
      const era = STAGE1_ERA_VERIFICATIONS.find((v) => v.castleId === c.castleId);
      expect(era?.eraLordHouse, c.castleId).toBe(c.house);
      expect(era?.eraKamon, c.castleId).toBe(c.kamon);
    }
  });

  it("keeps every candidate colour separable from existing clans, road and terrain (ΔE76)", () => {
    for (const c of INDEPENDENT_FACTION_CANDIDATES) {
      for (const e of EXISTING_CLAN_COLORS)
        expect(deltaE76(c.color, e.color), `${c.house} vs ${e.id}`).toBeGreaterThanOrEqual(35);
      for (const s of MAP_SURFACE_COLORS)
        expect(deltaE76(c.color, s.color), `${c.house} vs ${s.id}`).toBeGreaterThanOrEqual(30);
    }
    for (const a of INDEPENDENT_FACTION_CANDIDATES)
      for (const b of INDEPENDENT_FACTION_CANDIDATES)
        if (a.castleId < b.castleId)
          expect(deltaE76(a.color, b.color), `${a.house} vs ${b.house}`).toBeGreaterThanOrEqual(50);
  });

  it("distinguishes the two tomoe houses by swirl direction and flag cut, not colour alone", () => {
    const utsunomiya = candidate("utsunomiya-jo");
    const yuki = candidate("yuki-jo");
    if (utsunomiya.glyph.kind !== "tomoe" || yuki.glyph.kind !== "tomoe")
      throw new Error("both tomoe houses must use tomoe glyphs");
    expect(utsunomiya.glyph.direction).toBe(-1);
    expect(yuki.glyph.direction).toBe(1);
    // Same head placement; tail tips mirror across each head centre.
    expect(yuki.glyph.heads).toEqual(utsunomiya.glyph.heads);
    const left = utsunomiya.glyph;
    yuki.glyph.tailTips.forEach((tip, i) => {
      const head = left.heads[i];
      const other = left.tailTips[i];
      if (!head || !other) throw new Error("tomoe geometry incomplete");
      expect(tip.x + other.x).toBeCloseTo(2 * head.cx, 10);
      expect(tip.y + other.y).toBeCloseTo(2 * head.cy, 10);
    });
    const cuts = INDEPENDENT_FACTION_CANDIDATES.map((c) => c.flagCut);
    expect(new Set(cuts).size).toBe(3);
  });

  it("keeps glyph geometry inside the unit circle flag area", () => {
    for (const c of INDEPENDENT_FACTION_CANDIDATES) {
      if (c.glyph.kind === "tomoe") {
        expect(c.glyph.heads).toHaveLength(3);
        for (const h of c.glyph.heads)
          expect(Math.hypot(h.cx, h.cy) + h.r).toBeLessThanOrEqual(0.85);
        for (const t of c.glyph.tailTips) expect(Math.hypot(t.x, t.y)).toBeLessThanOrEqual(1.1);
      } else {
        expect(c.glyph.bars).toHaveLength(3);
        const ys = c.glyph.bars.map((bar) => bar.y);
        expect(ys).toEqual([...ys].sort((x, y) => x - y));
        for (const bar of c.glyph.bars) {
          expect(bar.x).toBeGreaterThanOrEqual(-1);
          expect(bar.x + bar.width).toBeLessThanOrEqual(1);
          expect(bar.y + bar.height).toBeLessThanOrEqual(1);
        }
        // Crescent cut is offset, so the moon is not a plain ring.
        expect(c.glyph.moonCut.cx).not.toBe(c.glyph.moonOuter.cx);
      }
    }
  });
});

describe("next four faction colours + territory tint at 11 factions", () => {
  const seven = [
    ...EXISTING_CLAN_COLORS.map((c) => c.color),
    ...INDEPENDENT_FACTION_CANDIDATES.map((c) => c.color),
  ];
  const eleven = [...seven, ...NEXT_FACTION_CANDIDATES.map((c) => c.color)];
  const surfaces = [...MAP_SURFACE_COLORS.map((s) => s.color), "#4A8C28", "#6B7024"];

  it("covers Sano/Ota/Ashina/Sugaya without inventing kamon", () => {
    expect(NEXT_FACTION_CANDIDATES.map((c) => c.castleId).sort()).toEqual(
      ["aizu-wakamatsu-jo", "iwatsuki-jo", "karasawayama-jo", "tsuchiura-jo"].sort(),
    );
    expect(NEXT_FACTION_CANDIDATES.find((c) => c.castleId === "tsuchiura-jo")?.kamon).toBeNull();
  });

  it("keeps flag colours separable (ΔE>=35) and white kamon readable", () => {
    for (const c of NEXT_FACTION_CANDIDATES) {
      for (const e of [...seven, ...surfaces])
        expect(deltaE76(c.color, e), `${c.house} vs ${e}`).toBeGreaterThanOrEqual(35);
      expect(whiteContrast(c.color), c.house).toBeGreaterThanOrEqual(3);
    }
    for (const a of NEXT_FACTION_CANDIDATES)
      for (const b of NEXT_FACTION_CANDIDATES)
        if (a.castleId < b.castleId)
          expect(deltaE76(a.color, b.color), `${a.house} vs ${b.house}`).toBeGreaterThanOrEqual(35);
  });

  it("territory fill alone cannot carry 11 factions; the border can", () => {
    // territoryStyleForLod wide: fillAlpha 0.24, borderAlpha 0.95.
    // Measured 2026-12-27 over plain/forest/mountain: fill min ΔE
    // 6.2-8.0 with 4-11 of 55 pairs under 10 (even Takeda vs Yuki is
    // 6.2 on plain), border min ΔE >= 33. So at 11 factions the wide
    // read must lean on border + flag, or fill alpha must rise:
    // alpha 0.5 lifts the fill minimum to >= 15.5 on every surface.
    const minPair = (alpha: number, bg: string) => {
      let min = Infinity;
      let under10 = 0;
      for (let i = 0; i < eleven.length; i++)
        for (let j = i + 1; j < eleven.length; j++) {
          const d = deltaE76(blendHex(eleven[i] ?? "", bg, alpha), blendHex(eleven[j] ?? "", bg, alpha));
          min = Math.min(min, d);
          if (d < 10) under10++;
        }
      return { min, under10 };
    };
    for (const bg of ["#7ED321", "#4A8C28", "#6B7024"]) {
      expect(minPair(0.24, bg).min, `fill ${bg}`).toBeLessThan(10);
      expect(minPair(0.24, bg).under10, `fill pairs ${bg}`).toBeGreaterThanOrEqual(4);
      expect(minPair(0.5, bg).min, `fill0.5 ${bg}`).toBeGreaterThanOrEqual(15);
      expect(minPair(0.95, bg).min, `border ${bg}`).toBeGreaterThanOrEqual(30);
    }
    expect(blendHex("#000000", "#FFFFFF", 0.5)).toBe("#808080");
  });
});
