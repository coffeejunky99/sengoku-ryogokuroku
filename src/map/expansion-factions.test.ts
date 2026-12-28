import { describe, expect, it } from "vitest";

import {
  CJ_STAGE8_PROVISIONAL_PALETTE,
  EXISTING_CLAN_COLORS,
  INDEPENDENT_FACTION_CANDIDATES,
  MAP_SURFACE_COLORS,
  NEXT_FACTION_CANDIDATES,
  NIHONMATSU_CJ_PALETTE_ALTERNATIVES,
  NIHONMATSU_CVD_ROBUST_CANDIDATE,
  STAGE8_FACTION_CANDIDATES,
  blendHex,
  deltaE76,
  simulateColorVision,
  whiteContrast,
  type ColorVision,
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
      } else if (c.glyph.kind === "moon-bars") {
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

describe("stage-8 last two factions: 13-faction colour set (MAP-105)", () => {
  const eleven = [
    ...EXISTING_CLAN_COLORS.map((c) => c.color),
    ...INDEPENDENT_FACTION_CANDIDATES.map((c) => c.color),
    ...NEXT_FACTION_CANDIDATES.map((c) => c.color),
  ];
  const thirteen = [...eleven, ...STAGE8_FACTION_CANDIDATES.map((c) => c.color)];
  const surfaces = [...MAP_SURFACE_COLORS.map((s) => s.color), "#4A8C28", "#6B7024"];

  it("covers Nihonmatsu-Hatakeyama and Hitachi-Edo with MAP-104 kamon", () => {
    expect(STAGE8_FACTION_CANDIDATES.map((c) => c.castleId).sort()).toEqual(
      ["mito-jo", "nihonmatsu-jo"].sort(),
    );
    expect(STAGE8_FACTION_CANDIDATES.find((c) => c.castleId === "nihonmatsu-jo")?.kamon).toBe(
      "足利二つ引",
    );
    expect(STAGE8_FACTION_CANDIDATES.find((c) => c.castleId === "mito-jo")?.kamon).toBe("左三つ巴");
  });

  it("keeps both new colours ΔE>=40 from all eleven factions and surfaces", () => {
    for (const c of STAGE8_FACTION_CANDIDATES) {
      for (const e of [...eleven, ...surfaces])
        expect(deltaE76(c.color, e), `${c.house} vs ${e}`).toBeGreaterThanOrEqual(40);
      expect(whiteContrast(c.color), c.house).toBeGreaterThanOrEqual(3);
    }
    const [a, b] = STAGE8_FACTION_CANDIDATES;
    if (!a || !b) throw new Error("stage-8 candidates incomplete");
    expect(deltaE76(a.color, b.color)).toBeGreaterThanOrEqual(40);
    // Whole 13-faction flag set: the tightest pair is the pre-existing
    // Uesugi/Hojo 34.4, so the two additions do not degrade the set.
    let min = Infinity;
    for (let i = 0; i < thirteen.length; i++)
      for (let j = i + 1; j < thirteen.length; j++)
        min = Math.min(min, deltaE76(thirteen[i] ?? "", thirteen[j] ?? ""));
    expect(min).toBeGreaterThanOrEqual(34);
    expect(min).toBeLessThan(35);
  });

  it("distinguishes Hitachi-Edo from Utsunomiya despite the same 左三つ巴", () => {
    const edo = STAGE8_FACTION_CANDIDATES.find((c) => c.castleId === "mito-jo");
    const utsunomiya = candidate("utsunomiya-jo");
    if (edo?.glyph.kind !== "tomoe" || utsunomiya.glyph.kind !== "tomoe")
      throw new Error("both houses must use tomoe glyphs");
    // Same kamon, same swirl: colour and flag cut carry the distinction.
    expect(edo.glyph.direction).toBe(utsunomiya.glyph.direction);
    expect(edo.flagCut).not.toBe(utsunomiya.flagCut);
    expect(deltaE76(edo.color, utsunomiya.color)).toBeGreaterThanOrEqual(70);
  });

  it("keeps the futatsuhiki bars inside the optional ring", () => {
    const hatakeyama = STAGE8_FACTION_CANDIDATES.find((c) => c.castleId === "nihonmatsu-jo");
    if (hatakeyama?.glyph.kind !== "bars")
      throw new Error("Hatakeyama must use the bars glyph");
    expect(hatakeyama.glyph.bars).toHaveLength(2);
    const ring = hatakeyama.glyph.ringRadius;
    if (ring === null) throw new Error("maru-ni variant radius must be carried");
    for (const bar of hatakeyama.glyph.bars) {
      // Bar corners stay inside the ring so both readings render cleanly.
      for (const x of [bar.x, bar.x + bar.width])
        for (const y of [bar.y, bar.y + bar.height])
          expect(Math.hypot(x, y)).toBeLessThan(ring);
    }
  });

  it("territory fill at 13 factions still needs border/flag or higher alpha", () => {
    // Measured 2026-12-29: fill alpha 0.24 min ΔE 6.2-8.0 with 5-14 of
    // 78 pairs under 10; alpha 0.5 lifts the minimum to >= 15.5 and the
    // 0.95 border stays >= 33.2 on plain/forest/mountain. Same reading
    // as the 11-faction check: wide-zoom territory must lean on border
    // + flag, or CJ raises fill alpha.
    const minPair = (alpha: number, bg: string) => {
      let min = Infinity;
      let under10 = 0;
      for (let i = 0; i < thirteen.length; i++)
        for (let j = i + 1; j < thirteen.length; j++) {
          const d = deltaE76(
            blendHex(thirteen[i] ?? "", bg, alpha),
            blendHex(thirteen[j] ?? "", bg, alpha),
          );
          min = Math.min(min, d);
          if (d < 10) under10++;
        }
      return { min, under10 };
    };
    for (const bg of ["#7ED321", "#4A8C28", "#6B7024"]) {
      expect(minPair(0.24, bg).min, `fill ${bg}`).toBeLessThan(10);
      expect(minPair(0.24, bg).under10, `fill pairs ${bg}`).toBeGreaterThanOrEqual(5);
      expect(minPair(0.5, bg).min, `fill0.5 ${bg}`).toBeGreaterThanOrEqual(15);
      expect(minPair(0.95, bg).min, `border ${bg}`).toBeGreaterThanOrEqual(30);
    }
  });
});

describe("Nihonmatsu alternatives against CJ's actual 23-castle palette (MAP-106)", () => {
  const cjEleven = CJ_STAGE8_PROVISIONAL_PALETTE.filter(
    (p) => !p.house.includes("（旧）"),
  ).map((p) => p.color);
  const surfaces = [...MAP_SURFACE_COLORS.map((s) => s.color), "#4A8C28", "#6B7024"];
  const mitoMagenta = "#FC00E8";

  it("reproduces CJ's finding: MAP-105 deep green collapses vs CJ Ashina/Sano", () => {
    expect(CJ_STAGE8_PROVISIONAL_PALETTE).toHaveLength(13);
    expect(cjEleven).toHaveLength(11);
    // CJ 2026-12-29 01:18: Ashina ΔE 26.72, Sano 29.13; Mito magenta
    // minimum is Hojo 43.78. Ground colours are AK research values,
    // not measured from CJ's build.
    expect(deltaE76("#102C18", "#486B51")).toBeCloseTo(26.72, 1);
    expect(deltaE76("#102C18", "#374151")).toBeCloseTo(29.13, 1);
    const mitoMin = Math.min(...cjEleven.map((c) => deltaE76(mitoMagenta, c)));
    expect(mitoMin).toBeCloseTo(43.78, 1);
  });

  it("every alternative clears ΔE 38 vs CJ eleven, Mito magenta and surfaces", () => {
    for (const alt of NIHONMATSU_CJ_PALETTE_ALTERNATIVES) {
      for (const e of [...cjEleven, mitoMagenta, ...surfaces])
        expect(deltaE76(alt.color, e), `${alt.color} vs ${e}`).toBeGreaterThanOrEqual(38);
      expect(alt.flagCut).toBe("swallowtail");
    }
    const [balanced, lightest, darkest] = NIHONMATSU_CJ_PALETTE_ALTERNATIVES;
    if (!balanced || !lightest || !darkest) throw new Error("alternatives incomplete");
    // Balanced dusty rose: white bars stay readable (contrast >= 4.5)
    // where the ΔE-maximal light rose is marginal (3.07).
    expect(whiteContrast(balanced.color)).toBeGreaterThanOrEqual(4.5);
    expect(whiteContrast(lightest.color)).toBeLessThan(3.5);
    expect(whiteContrast(darkest.color)).toBeGreaterThanOrEqual(10);
  });

  it("territory tint, not flag colour, binds; set minimum is pre-existing", () => {
    const balanced = NIHONMATSU_CJ_PALETTE_ALTERNATIVES[0];
    if (!balanced) throw new Error("balanced alternative missing");
    const others = [...cjEleven, mitoMagenta];
    for (const bg of ["#7ED321", "#4A8C28", "#6B7024"]) {
      const nearest = (alpha: number) =>
        Math.min(
          ...others.map((o) =>
            deltaE76(blendHex(balanced.color, bg, alpha), blendHex(o, bg, alpha)),
          ),
        );
      expect(nearest(0.24), `fill ${bg}`).toBeLessThan(10);
      expect(nearest(0.5), `fill0.5 ${bg}`).toBeGreaterThanOrEqual(14);
      expect(nearest(0.95), `border ${bg}`).toBeGreaterThanOrEqual(35);
    }
    // Tightest flag pair in CJ's eleven is Kokujin/Sano 21.4, which no
    // Nihonmatsu colour can fix; kamon/flag cut must carry that pair.
    let min = Infinity;
    for (let i = 0; i < cjEleven.length; i++)
      for (let j = i + 1; j < cjEleven.length; j++)
        min = Math.min(min, deltaE76(cjEleven[i] ?? "", cjEleven[j] ?? ""));
    expect(min).toBeCloseTo(21.38, 1);
    expect(deltaE76("#64748B", "#374151")).toBeCloseTo(21.38, 1);
  });
});

describe("colour-vision-deficiency check vs CJ palette (MAP-107)", () => {
  const cjEleven = CJ_STAGE8_PROVISIONAL_PALETTE.filter(
    (p) => !p.house.includes("（旧）"),
  ).map((p) => p.color);
  const others = [...cjEleven, "#FC00E8"];
  const visions: ColorVision[] = ["protanopia", "deuteranopia", "tritanopia"];
  const cvdMin = (color: string, vision: ColorVision) =>
    Math.min(
      ...others.map((o) =>
        deltaE76(simulateColorVision(color, vision), simulateColorVision(o, vision)),
      ),
    );

  it("MAP-106 dusty rose collapses vs neighbour Ashina under protanopia", () => {
    const dusty = NIHONMATSU_CJ_PALETTE_ALTERNATIVES[0];
    if (!dusty) throw new Error("dusty rose missing");
    // Normal vision separates the pair widely; protanopia does not,
    // so Ashina/Nihonmatsu must differ by kamon and flag cut, not
    // colour alone.
    expect(deltaE76(dusty.color, "#486B51")).toBeGreaterThan(38);
    expect(
      deltaE76(
        simulateColorVision(dusty.color, "protanopia"),
        simulateColorVision("#486B51", "protanopia"),
      ),
    ).toBeLessThan(6);
    expect(cvdMin(dusty.color, "deuteranopia")).toBeLessThan(15);
  });

  it("light rose and near-black brown keep every CVD minimum above 10", () => {
    for (const alt of NIHONMATSU_CJ_PALETTE_ALTERNATIVES.slice(1))
      for (const vision of visions)
        expect(cvdMin(alt.color, vision), `${alt.color} ${vision}`).toBeGreaterThan(10);
  });

  it("CVD-robust purple trades normal-vision separation for worst-vision 25+", () => {
    const purple = NIHONMATSU_CVD_ROBUST_CANDIDATE;
    for (const vision of visions)
      expect(cvdMin(purple.color, vision), vision).toBeGreaterThanOrEqual(25);
    // Normal-vision minimum (Hojo) is below the MAP-106 ΔE 38 line.
    const normalMin = Math.min(...others.map((o) => deltaE76(purple.color, o)));
    expect(normalMin).toBeGreaterThan(30);
    expect(normalMin).toBeLessThan(38);
    expect(whiteContrast(purple.color)).toBeGreaterThanOrEqual(9);
  });

  it("CJ's existing palette already collapses under CVD, so colour alone cannot identify clans", () => {
    const sim = (hex: string, vision: ColorVision) => simulateColorVision(hex, vision);
    // Deuteranopia: Yuki/Sano, Uesugi/Hojo, Mito magenta/Uesugi.
    expect(deltaE76(sim("#AD1457", "deuteranopia"), sim("#374151", "deuteranopia"))).toBeLessThan(3);
    expect(deltaE76(sim("#2563EB", "deuteranopia"), sim("#7C3AED", "deuteranopia"))).toBeLessThan(3);
    expect(deltaE76(sim("#FC00E8", "deuteranopia"), sim("#2563EB", "deuteranopia"))).toBeLessThan(5);
    // Protanopia: Narita/Ota. Tritanopia: Takeda/Yuki.
    expect(deltaE76(sim("#EF6C00", "protanopia"), sim("#A16207", "protanopia"))).toBeLessThan(12);
    expect(deltaE76(sim("#B3261E", "tritanopia"), sim("#AD1457", "tritanopia"))).toBeLessThan(10);
  });
});
