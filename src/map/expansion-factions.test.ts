import { describe, expect, it } from "vitest";

import {
  EXISTING_CLAN_COLORS,
  INDEPENDENT_FACTION_CANDIDATES,
  MAP_SURFACE_COLORS,
  deltaE76,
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
