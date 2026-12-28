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
 * sources, Sugaya's is unconfirmed, so both stay plain-flag until CJ
 * decides; Ota's kikyo and Ashina's maru-ni-mitsubikiryu are the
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
    kamon: null,
    color: "#BF7C39",
    flagCut: "rect",
    note: "黄土。成田（橙）とは明度差で区別し旗形も変える。家紋未確認のため無地旗、広域地形（A案）採用が前提",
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
