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
