// Independent-faction display candidates for the next stage-1 castles
// (AK map lead, 2026-12-27).
//
// CJ's 2026-12-27 13:15 note: Kawagoe and Komoro joined the existing
// factions (12 castles), while Utsunomiya, Yuki and Oshi need their own
// faction/diplomacy decision and must not be folded into an existing
// ruler by guesswork. This module prepares only the map-display side of
// that decision for those three houses, whose era lord and kamon are
// already source-confirmed (expansion-readiness.ts, data/kamon-stage1.md):
//   - a candidate flag/territory colour per house, checked by CIE76 ΔE
//     against the four existing clan colours, the road colour and the
//     main terrain colours so flags and territory tints stay separable;
//   - original simplified kamon glyph geometry in unit-circle
//     coordinates (no copied assets), with the tomoe swirl direction
//     encoded explicitly because Utsunomiya (左三つ巴) and Yuki
//     (右三つ巴) differ only by direction;
//   - a distinct flag cut per house as a secondary cue, since the tomoe
//     direction is hard to read at small flag sizes (kamon-stage1.md).
// It decides no faction, diplomacy, stat or game rule; nothing in the
// runtime imports it yet and frozen v16 is untouched.

export type FlagCut = "rect" | "swallowtail" | "pennant";

export interface GlyphCircle {
  cx: number;
  cy: number;
  r: number;
}

export type KamonGlyph =
  | {
      kind: "tomoe";
      /** -1 = left (counter-clockwise swirl), +1 = right. */
      direction: -1 | 1;
      /** Three comma heads on the unit circle. */
      heads: readonly GlyphCircle[];
      /** Tail tip of each head, offset tangentially by `direction`. */
      tailTips: readonly { x: number; y: number }[];
    }
  | {
      kind: "bars";
      /** Horizontal bars (二つ引両 = 2), unit coords, top to bottom. */
      bars: readonly { x: number; y: number; width: number; height: number }[];
      /**
       * Optional ring radius for the 丸に… variant, or null for the plain
       * form. Which form is canonical is a CJ decision (MAP-104), so the
       * geometry carries both readings instead of picking one.
       */
      ringRadius: number | null;
    }
  | {
      kind: "kikko-kikyo";
      /** Hexagon (亀甲) vertices, unit coords, first vertex at top. */
      hexagon: readonly { x: number; y: number }[];
      /** Five kikyo petals: tip point + petal centre, unit coords. */
      petals: readonly { tip: { x: number; y: number }; centre: GlyphCircle }[];
    }
  | {
      kind: "moon-bars";
      /** Crescent = outer circle minus the offset cut circle. */
      moonOuter: GlyphCircle;
      moonCut: GlyphCircle;
      /** Three horizontal bars under the moon (三つ引両), unit coords. */
      bars: readonly { x: number; y: number; width: number; height: number }[];
    };

export interface FactionDisplayCandidate {
  castleId: string;
  castleName: string;
  house: string;
  kamon: string;
  /** Candidate flag/territory colour (CJ decides adoption). */
  color: string;
  flagCut: FlagCut;
  glyph: KamonGlyph;
  /** Why this colour/cut, in Japanese for CJ review. */
  note: string;
}

/** Existing clan colours from data/tile-map.v3.json (read-only reference). */
export const EXISTING_CLAN_COLORS: readonly { id: string; color: string }[] = [
  { id: "clan_takeda", color: "#B3261E" },
  { id: "clan_uesugi", color: "#2563EB" },
  { id: "clan_hojo", color: "#7C3AED" },
  { id: "clan_kokujin", color: "#64748B" },
];

/** Road and main terrain colours the flag/tint must not blend into. */
export const MAP_SURFACE_COLORS: readonly { id: string; color: string }[] = [
  { id: "road", color: "#F0D682" },
  { id: "plain", color: "#7ED321" },
  { id: "sea", color: "#2696D6" },
];

function tomoeGlyph(direction: -1 | 1): KamonGlyph {
  const heads: GlyphCircle[] = [];
  const tailTips: { x: number; y: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
    const cx = 0.45 * Math.cos(a);
    const cy = 0.45 * Math.sin(a);
    heads.push({ cx, cy, r: 0.38 });
    // Tail sweeps tangentially; the sign is the only left/right cue.
    const ta = a + direction * (Math.PI / 2);
    tailTips.push({ x: cx + 0.62 * Math.cos(ta), y: cy + 0.62 * Math.sin(ta) });
  }
  return { kind: "tomoe", direction, heads, tailTips };
}

/**
 * Original simplified 亀甲の内に桔梗 geometry (MAP-111): a point-top
 * hexagon ring with five pointed petals inside. The kamon name is
 * source-confirmed for Sugaya (Tsuchiura City Museum, MAP-108; CJ
 * 2026-12-29 12:15 re-verified and integrated a simplified drawing);
 * this geometry is AK's own, no historical figure is copied.
 */
export function kikkoKikyoGlyph(): KamonGlyph {
  const hexagon = Array.from({ length: 6 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    return { x: 0.92 * Math.cos(a), y: 0.92 * Math.sin(a) };
  });
  const petals = Array.from({ length: 5 }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return {
      tip: { x: 0.58 * Math.cos(a), y: 0.58 * Math.sin(a) },
      centre: { cx: 0.3 * Math.cos(a), cy: 0.3 * Math.sin(a), r: 0.2 },
    };
  });
  return { kind: "kikko-kikyo", hexagon, petals };
}

export const INDEPENDENT_FACTION_CANDIDATES: readonly FactionDisplayCandidate[] = [
  {
    castleId: "utsunomiya-jo",
    castleName: "宇都宮城",
    house: "宇都宮氏",
    kamon: "左三つ巴",
    color: "#00897B",
    flagCut: "rect",
    glyph: tomoeGlyph(-1),
    note: "青緑。既存4勢力との最小ΔEは国人勢力（灰）との36.8。旗は通常の長方形",
  },
  {
    castleId: "yuki-jo",
    castleName: "結城城",
    house: "結城氏",
    kamon: "右三つ巴",
    color: "#AD1457",
    flagCut: "swallowtail",
    glyph: tomoeGlyph(1),
    note: "深紅紫。既存4勢力との最小ΔEは武田家（赤）との38.0。宇都宮と巴の向きだけでは小サイズで判別しにくいため旗は燕尾形で二重に区別",
  },
  {
    castleId: "oshi-jo",
    castleName: "忍城",
    house: "成田氏",
    kamon: "月に三つ引両",
    color: "#EF6C00",
    flagCut: "pennant",
    glyph: {
      kind: "moon-bars",
      moonOuter: { cx: 0, cy: -0.42, r: 0.4 },
      moonCut: { cx: 0.22, cy: -0.52, r: 0.34 },
      bars: [-0.02, 0.3, 0.62].map((y) => ({ x: -0.62, y, width: 1.24, height: 0.16 })),
    },
    note: "橙。既存4勢力との最小ΔEは武田家（赤）との36.7、街道の黄とも59.8。旗は三角旗形",
  },
];

/**
 * Next four houses CJ may need colours for (2026-12-27 19:45 check):
 * Sano/Ota already fight as plain-flag test factions in the 19-castle
 * build, Ashina (Kurokawa) and Sugaya (Tsuchiura) wait on the wide-area
 * terrain. Colours were picked by grid search (Lab lightness 28-68 so
 * white kamon stays readable) maximising the minimum CIE76 ΔE against
 * the seven colours above plus road/plain/sea/forest/mountain; every
 * candidate keeps ΔE >= 35 to all seven and to the surfaces. Kamon is
 * reported, never invented: Sano's tomoe direction is unspecified in
 * sources, so Sano stays plain-flag until CJ decides; Sugaya's
 * 亀甲の内に桔梗 was source-confirmed later (MAP-108, glyph MAP-111);
 * Ota's kikyo and Ashina's maru-ni-mitsubikiryu are the
 * sourced names from expansion-readiness/expansion-notes.
 */
export interface NextFactionCandidate {
  castleId: string;
  castleName: string;
  house: string;
  /** Sourced kamon name, or null = unconfirmed, never guessed. */
  kamon: string | null;
  color: string;
  flagCut: FlagCut;
  /** Original simplified glyph when the kamon is source-confirmed. */
  glyph?: KamonGlyph;
  note: string;
}

export const NEXT_FACTION_CANDIDATES: readonly NextFactionCandidate[] = [
  {
    castleId: "karasawayama-jo",
    castleName: "唐沢山城",
    house: "佐野氏",
    kamon: "三つ巴（向き未特定）",
    color: "#B656BF",
    flagCut: "pennant",
    note: "薄紫。宇都宮（青緑）・結城（深紅紫）とは色と三角旗形で区別し、巴の向きが分かるまで紋は入れない",
  },
  {
    castleId: "iwatsuki-jo",
    castleName: "岩槻城",
    house: "太田氏",
    kamon: "桔梗",
    color: "#733E34",
    flagCut: "rect",
    note: "茶。1567年以降は後北条直轄のため、太田勢力として出すかはCJ判断",
  },
  {
    castleId: "aizu-wakamatsu-jo",
    castleName: "黒川城",
    house: "蘆名氏",
    kamon: "丸に三引両",
    color: "#2A438C",
    flagCut: "swallowtail",
    note: "紺。上杉（青）・国人（灰）とは明度差と燕尾形で区別。広域地形（A案）採用が前提",
  },
  {
    castleId: "tsuchiura-jo",
    castleName: "土浦城",
    house: "菅谷氏",
    kamon: "亀甲の内に桔梗",
    color: "#BF7C39",
    flagCut: "rect",
    glyph: kikkoKikyoGlyph(),
    note: "黄土。成田（橙）とは明度差で区別し旗形も変える。家紋は土浦市立博物館資料（関東幕注文由来）で亀甲の内に桔梗と確認済み（MAP-108、CJ 12/29 12:15再照合・簡略図案統合済み）。異伝（亀甲に十二葉菊／亀甲に巴）はCJ判断。広域地形（A案）採用が前提",
  },
];

/**
 * The last two houses of CJ's private 23-castle / 13-faction stage 8
 * (2026-12-29, MAP-105): Nihonmatsu-Hatakeyama and Hitachi-Edo, whose
 * kamon were source-confirmed in MAP-104 but which had no flag colour
 * yet, so the 13-faction set could not be checked as a whole.
 *
 * Colours were picked by grid search (step 4, Lab lightness 15-68,
 * white-kamon contrast >= 3) maximising the minimum CIE76 ΔE against
 * the eleven colours above plus road/plain/sea/forest/mountain. At 13
 * factions the hue space is nearly exhausted: the best pair keeps
 * ΔE >= 41.7 to everything, but only by going very dark (deep green)
 * and very vivid (magenta). A muted alternative pair (#C87CA0 /
 * #FC28F0, saturation <= 0.85) drops the minimum to 36.3. Which
 * trade-off to take is CJ's adoption decision; these are candidates,
 * nothing in the runtime imports them and frozen v16 is untouched.
 *
 * Hitachi-Edo shares 左三つ巴 with Utsunomiya, so colour and flag cut
 * must both differ (teal rect vs magenta pennant, ΔE 77+). Hatakeyama's
 * 足利二つ引 carries the 丸に二つ引両 variant from MAP-104 as
 * ringRadius, undecided.
 */
export const STAGE8_FACTION_CANDIDATES: readonly FactionDisplayCandidate[] = [
  {
    castleId: "nihonmatsu-jo",
    castleName: "二本松城",
    house: "二本松畠山氏",
    kamon: "足利二つ引",
    color: "#102C18",
    flagCut: "swallowtail",
    glyph: {
      kind: "bars",
      bars: [-0.34, 0.1].map((y) => ({ x: -0.68, y, width: 1.36, height: 0.24 })),
      ringRadius: 0.92,
    },
    note: "深緑（ほぼ黒緑）。既存11勢力・地表面との最小ΔEは宇都宮（青緑）との41.7。白紋コントラスト15.1。丸に二つ引両の異伝はringRadiusとして保持し、円の有無はCJ判断",
  },
  {
    castleId: "mito-jo",
    castleName: "水戸城",
    house: "常陸江戸氏",
    kamon: "左三つ巴",
    color: "#FC00E8",
    flagCut: "pennant",
    glyph: tomoeGlyph(-1),
    note: "マゼンタ。最小ΔEは佐野（薄紫）との43.3、同じ左三つ巴の宇都宮（青緑・長方形）とは色も旗形（三角旗）も変えて区別。鮮やかすぎる場合は彩度を落とした代替案で最小ΔE36.3まで下がる",
  },
];

/**
 * CJ's actual provisional 13-faction palette in the private 23-castle
 * build (CJ independent check, 2026-12-29 01:18, MAP-106). It differs
 * from the AK candidates above for Sano/Ota/Sugaya/Ashina, so the
 * MAP-105 Nihonmatsu deep green #102C18 -- ΔE >= 41.7 against the AK
 * eleven -- drops to ΔE 26.7 against CJ's Ashina #486B51 and 29.1
 * against CJ's Sano #374151. The Mito magenta #FC00E8 still holds
 * (minimum ΔE 43.8 vs Hojo). Ground colours below remain AK research
 * values, not measured from CJ's build, so surface ΔE is indicative.
 * Historical kamon evidence (MAP-104) is separate from this colour
 * evaluation; no formal colour, save data or runtime is changed.
 */
export const CJ_STAGE8_PROVISIONAL_PALETTE: readonly { house: string; color: string }[] = [
  { house: "武田", color: "#B3261E" },
  { house: "上杉", color: "#2563EB" },
  { house: "北条", color: "#7C3AED" },
  { house: "国人", color: "#64748B" },
  { house: "宇都宮", color: "#00897B" },
  { house: "結城", color: "#AD1457" },
  { house: "成田", color: "#EF6C00" },
  { house: "佐野", color: "#374151" },
  { house: "太田", color: "#A16207" },
  { house: "菅谷", color: "#8D4D8C" },
  { house: "水戸江戸（旧）", color: "#586B36" },
  { house: "二本松畠山（旧）", color: "#795B43" },
  { house: "蘆名", color: "#486B51" },
];

/**
 * Nihonmatsu alternatives re-searched against CJ's eleven (palette
 * above minus the old Mito/Nihonmatsu colours) plus the Mito magenta
 * candidate and road/plain/sea/forest/mountain, grid step 4:
 *   - #C8807C light rose maximises the minimum ΔE (41.6, vs Kokujin)
 *     at Lab L 60.9, but white-kamon contrast is only 3.07, marginal
 *     for the white futatsuhiki bars at small flag sizes.
 *   - #A4645C dusty rose (recommended balance) keeps minimum ΔE 38.6
 *     (vs Ota; Kokujin 39.2, Yuki 39.6, Takeda 40.2) with contrast
 *     4.61 and L 49.2; nearest surface is mountain at ΔE 45.0.
 *   - #4C1804 near-black brown reaches ΔE 42.7 with contrast 14.6
 *     but repeats the MAP-105 darkness problem (L 16.5).
 * All three separate far better from geographic neighbours Ashina
 * (ΔE 26.7 for the deep green) and Utsunomiya than the MAP-105
 * colour does under CJ's palette. Territory tint stays the binding
 * constraint: at fill alpha 0.24 the dusty rose's nearest blended
 * neighbour is ΔE 5.7-9.2, rising to 14.1-19.3 at alpha 0.5 and
 * 35.9+ for the 0.95 border, so wide zoom still needs border + flag.
 * The whole CJ set's tightest flag pair is pre-existing Kokujin/Sano
 * ΔE 21.4 (then Utsunomiya/Ashina 22.1); no Nihonmatsu choice fixes
 * that, so those pairs must lean on kamon/flag cut, not colour alone.
 * Flag cut: keep swallowtail. The horizontal bars + optional ring
 * need width, so a pennant taper would crowd the glyph; swallowtail
 * also balances the AK cut distribution (3 rect / 3 swallowtail /
 * 3 pennant among the nine expansion houses). If CJ gives Ashina a
 * swallowtail too, Nihonmatsu/Ashina then differ by colour and glyph
 * (futatsuhiki vs maru-ni-mitsubikiryu), not by cut -- and whether
 * the swallowtail notch clips the ring at render size is unverified
 * until CJ's renderer draws it.
 */
export const NIHONMATSU_CJ_PALETTE_ALTERNATIVES: readonly {
  color: string;
  flagCut: FlagCut;
  note: string;
}[] = [
  {
    color: "#A4645C",
    flagCut: "swallowtail",
    note: "くすみ薔薇、通常視最小ΔE38.6（太田）、白紋コントラスト4.61、L49.2。地表面最近は山45.0。ただし線形CVD（MAP-109）ではP型で隣接蘆名とΔE3.79に潰れ、T型最小7.14",
  },
  {
    color: "#C8807C",
    flagCut: "swallowtail",
    note: "通常視最小ΔE最大41.6（国人）だが白紋コントラスト3.07で小サイズの白い二つ引が弱い。線形CVD最小はP6.51/D21.97/T14.99",
  },
  {
    color: "#4C1804",
    flagCut: "swallowtail",
    note: "通常視最小ΔE42.7・コントラスト14.6、線形CVD最小P21.51/D27.99/T31.14と全型強いがL16.5のほぼ黒茶で、深緑案の暗さ問題が残る",
  },
];

/** Alpha-blend a #RRGGBB colour over another (territory tint model). */
export function blendHex(fg: string, bg: string, alpha: number): string {
  const ch = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  const mix = (i: number) =>
    Math.round(ch(fg, i) * alpha + ch(bg, i) * (1 - alpha))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${mix(1)}${mix(3)}${mix(5)}`;
}

/** WCAG contrast ratio of white (kamon) on a #RRGGBB flag colour. */
export function whiteContrast(hex: string): number {
  const lin = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const [r, g, b] = lin as [number, number, number];
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

/** CIE76 ΔE between two #RRGGBB colours (sRGB, D65). */
export function deltaE76(a: string, b: string): number {
  const lab = (hex: string): [number, number, number] => {
    const lin = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const [r, g, bl] = lin as [number, number, number];
    const xyz: [number, number, number] = [
      (r * 0.4124 + g * 0.3576 + bl * 0.1805) / 0.95047,
      r * 0.2126 + g * 0.7152 + bl * 0.0722,
      (r * 0.0193 + g * 0.1192 + bl * 0.9505) / 1.08883,
    ];
    const f = xyz.map((t) => (t > 0.008856 ? t ** (1 / 3) : 7.787 * t + 16 / 116)) as [
      number,
      number,
      number,
    ];
    return [116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])];
  };
  const [l1, a1, b1] = lab(a);
  const [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/**
 * Colour-vision-deficiency check of the MAP-106 Nihonmatsu
 * alternatives under CJ's actual palette, using the Machado et al.
 * (2009) severity-1.0 simulation matrices. MAP-107 originally
 * applied the matrices to gamma-encoded sRGB, which is wrong: the
 * matrices act on linear RGB (CJ 2026-12-29 09:19, citing the
 * colorspace package's simulate_cvd, linear=TRUE, and Machado
 * p.1294). MAP-109 fixes simulateColorVision to decode sRGB to
 * linear, apply the matrix, clip, and re-encode, and re-derives
 * every figure below; CJ's linear-condition numbers reproduce
 * exactly (dusty rose P/D/T minima 3.79/12.28/7.14, light rose
 * 6.51/21.97/14.99, near-black brown 21.51/27.99/31.14, dark
 * purple 26.36/26.11/15.91 -- so the MAP-107 claims "purple 25+
 * in every vision" and "light rose 10+ in every vision" do not
 * hold). Findings under the linear condition:
 *   - Dusty rose #A4645C still collapses against geographic
 *     neighbour Ashina #486B51 under protanopia (ΔE 3.79) and is
 *     weak under tritanopia (minimum 7.14 vs Ota).
 *   - Light rose #C8807C fails protanopia (6.51 vs Utsunomiya);
 *     only near-black brown #4C1804 keeps every CVD minimum
 *     above 20, at L 16.5 darkness.
 *   - Dark purple #7C0094 is strong in P/D (26+) but tritanopia
 *     drops to 15.91 (Sugaya), and normal minimum is 33.9.
 *   - Re-running the grid search (step 4, contrast >= 4.5,
 *     L 30-65) under the linear condition, the worst-vision
 *     optimum is #602C90 at 21.8 but normal minimum falls to
 *     26.4; #642898 balances normal 31.1 with CVD minima 21.2+.
 *     Restricting to normal minimum >= 38, the best CVD worst
 *     case is muted dark red-brown #743830 (normal 38.0, P 14.83,
 *     D 12.84, T 16.90, contrast 8.93, L 31.2, nearest surface
 *     mountain 46.7) -- better than dusty rose on every CVD
 *     minimum and contrast, at the cost of a darker flag.
 *   - CJ's existing palette collapses under linear CVD too
 *     (protanopia: Yuki/Sano 2.22, Mito magenta/Uesugi 4.12 -- so
 *     the Mito candidate is not separable from Uesugi by colour
 *     alone under P; deuteranopia: Yuki/Ashina 0.82,
 *     Uesugi/Hojo 1.93; tritanopia: Kokujin/Ashina 9.25).
 * So colour can never be the only clan identifier (AGENTS.md UI
 * rule): kamon glyph (historically attested only, per the user
 * 2026-12-29), flag cut and castle labels must carry CVD
 * identification. Formal adoption stays on hold with CJ;
 * planning data only, runtime not wired, frozen v16 unchanged.
 */
export type ColorVision = "protanopia" | "deuteranopia" | "tritanopia";

const CVD_MATRICES: Record<ColorVision, readonly (readonly number[])[]> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

/**
 * Simulate a #RRGGBB colour under a colour-vision deficiency.
 * Machado et al. (2009) matrices act on linear RGB, so decode
 * sRGB first, clip in linear space, then re-encode (MAP-109).
 */
export function simulateColorVision(hex: string, vision: ColorVision): string {
  const decode = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const encode = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  const lin = [1, 3, 5].map((i) => decode(parseInt(hex.slice(i, i + 2), 16) / 255));
  const m = CVD_MATRICES[vision];
  const out = m.map((row) =>
    Math.min(1, Math.max(0, row.reduce((sum, v, j) => sum + v * (lin[j] ?? 0), 0))),
  );
  return `#${out
    .map((v) =>
      Math.round(encode(v) * 255)
        .toString(16)
        .padStart(2, "0")
        .toUpperCase(),
    )
    .join("")}`;
}

/** CVD-robust Nihonmatsu candidate from the MAP-107 grid search. */
export const NIHONMATSU_CVD_ROBUST_CANDIDATE: {
  color: string;
  flagCut: FlagCut;
  note: string;
} = {
  color: "#7C0094",
  flagCut: "swallowtail",
  note: "濃紫。線形CVD（MAP-109）ではP26.36/D26.11と強いがT15.91（菅谷）まで下がり、通常視最小も北条33.9。白紋コントラスト9.19。紫・マゼンタ系が4勢力目になる",
};

/**
 * Balanced Nihonmatsu candidate from the MAP-109 linear-CVD grid
 * search: the best CVD worst case among colours keeping normal
 * minimum ΔE >= 38 (see the CVD comment above). Adoption is CJ's
 * decision; formal colour remains on hold.
 */
export const NIHONMATSU_LINEAR_CVD_BALANCED_CANDIDATE: {
  color: string;
  flagCut: FlagCut;
  note: string;
} = {
  color: "#743830",
  flagCut: "swallowtail",
  note: "くすんだ濃赤茶。通常視最小ΔE38.0、線形CVD最小P14.83/D12.84/T16.90、白紋コントラスト8.93、L31.2、地表面最近は山46.7。通常視38以上の中でCVD最悪値が最良だが、くすみ薔薇より暗い",
};

/**
 * MAP-110 CVD identification audit (2026-12-29): every pair in CJ's
 * provisional palette -- with the Mito magenta candidate and the
 * MAP-109 balanced Nihonmatsu candidate #743830 substituted for the
 * two old colours -- whose simulated ΔE falls below the threshold,
 * per vision type. Colour alone therefore cannot identify these
 * pairs (AGENTS.md UI rule); each needs a non-colour cue that is
 * already documented in AK data or still missing:
 *   - P: 結城/佐野 2.22 -- both tomoe, Sano's swirl direction is
 *     still unspecified, so flag cut (swallowtail vs pennant
 *     candidate) and castle label must carry it until the kamon
 *     direction is sourced. 上杉/水戸江戸候補 4.12 -- Mito is a
 *     pennant with 左三つ巴; Uesugi's cut/kamon in CJ's build are
 *     not in AK data, so this pair is a CJ-side cue check.
 *   - D: 結城/蘆名 0.82 (右三つ巴 vs 丸に三引両: glyph differs),
 *     上杉/北条 1.93 (both existing clans; cue check is CJ-side),
 *     国人/菅谷 7.42 (Sugaya kamon confirmed 亀甲の内に桔梗 in
 *     MAP-108 but not yet in display data; Kokujin is a grouping,
 *     not one house, so label matters), 武田/太田 9.91 (太田桔梗
 *     sourced; Takeda glyph not in AK display data).
 *   - T: 国人/蘆名 9.25 (丸に三引両 glyph vs grouping label).
 * The Nihonmatsu candidate #743830 appears in no collapsing pair
 * (worst CVD minimum 12.84), and normal-vision tightest pair stays
 * 国人/佐野 21.38. Planning audit only; adoption stays with CJ,
 * runtime not wired, frozen v16 unchanged.
 */
export const CJ_PALETTE_WITH_CANDIDATES: readonly { house: string; color: string }[] = [
  ...CJ_STAGE8_PROVISIONAL_PALETTE.filter(
    (p) => p.house !== "水戸江戸（旧）" && p.house !== "二本松畠山（旧）",
  ),
  { house: "水戸江戸候補", color: "#FC00E8" },
  { house: "二本松候補", color: NIHONMATSU_LINEAR_CVD_BALANCED_CANDIDATE.color },
];

/** ΔE below which two flag colours are treated as collapsed. */
export const CVD_COLLAPSE_THRESHOLD = 10;

export interface CvdCollapsePair {
  a: string;
  b: string;
  deltaE: number;
}

/**
 * All pairs in `palette` collapsing under `vision`, sorted by ΔE.
 * Lets CJ re-run the audit on any palette change instead of trusting
 * the figures quoted in comments.
 */
export function cvdCollapsePairs(
  palette: readonly { house: string; color: string }[],
  vision: ColorVision,
  threshold: number = CVD_COLLAPSE_THRESHOLD,
): CvdCollapsePair[] {
  const simulated = palette.map((p) => ({
    house: p.house,
    color: simulateColorVision(p.color, vision),
  }));
  const pairs: CvdCollapsePair[] = [];
  for (let i = 0; i < simulated.length; i++) {
    for (let j = i + 1; j < simulated.length; j++) {
      const a = simulated[i];
      const b = simulated[j];
      if (!a || !b) continue;
      const d = deltaE76(a.color, b.color);
      if (d < threshold) pairs.push({ a: a.house, b: b.house, deltaE: d });
    }
  }
  return pairs.sort((x, y) => x.deltaE - y.deltaE);
}
