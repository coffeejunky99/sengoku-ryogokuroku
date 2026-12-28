// Castle-name label density at whole-map fit zoom (AK map lead, 2026-12-27).
//
// CJ integrated 19 castles on 2026-12-27 16:15 (stage1-expansion=4) and
// the 18:15 slot left the wide-area terrain plan unadopted, so this slot
// checks the next readability risk that does not depend on that decision:
// do all 19 castle names still fit on one phone screen? The current
// renderer (TileMapRenderer) shows every name at wide LOD, counter-scaled
// to ~13px on screen, placed above/below by castleLabelSide (nearest
// neighbour only). That rule was tuned for 10 castles; in the Kanto
// cluster (Minowa/Hachigata/Oshi/Matsuyama/Kawagoe/Iwatsuki) neighbours
// form chains, so a nearest-only side choice can still collide.
//
// This module mirrors the renderer's label geometry (font 22px, padding
// x5/y2, offset 34 logical px, marker counter-scale clamp(0.5/zoom,1,2.2),
// label counter-scale clamp(13/(22*markerScale*zoom),1,2.5) at wide LOD)
// and measures label-rectangle overlaps at fit zoom per viewport. It also
// prototypes a greedy placement (most-constrained castle first; side
// above/below plus a horizontal shift in marker coordinates) that CJ can
// adopt in the renderer. Planning only: nothing in the runtime imports
// it yet, no game rule/faction/stat decision, frozen v16 untouched.
// Text width is approximated as one em per character (full-width kana/
// kanji names); real Phaser text metrics may differ by a few px, so
// near-zero overlaps still need a real-screen check.
import { castleLabelSide, type CastleView } from "./tile-map";

export interface LabelCastle {
  id: string;
  name: string;
  tile: { x: number; y: number };
}

export interface Viewport {
  width: number;
  height: number;
}

export interface LabelRect {
  castleId: string;
  name: string;
  side: "above" | "below";
  /** Horizontal shift in marker (logical) coordinates. */
  dxLogical: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface LabelOverlap {
  aId: string;
  bId: string;
  overlapWidthPx: number;
  overlapHeightPx: number;
  overlapAreaPx: number;
}

export interface LabelDensityOptions {
  /** Cap on the label counter-scale (renderer default 2.5). At phone
   *  fit zoom on terrain B the uncapped scale is ~1.72 (13px target),
   *  so a cap below that is how a smaller all-names font is expressed. */
  labelScaleCap?: number;
  /** Horizontal shift candidates (marker coordinates). */
  shiftOptions?: readonly number[];
  /** Multiplier on the approximated text width (1 = one em per
   *  character). Bold capital labels and real Phaser metrics can run
   *  wider than the approximation, so >1 probes that sensitivity. */
  textWidthFactor?: number;
  /** Weight of label-vs-neighbour-flag overlap area in the greedy
   *  cost (default 1, same units as label-label overlap). Without it
   *  the 23-castle phone placement fully covers three neighbours'
   *  flags (2026-12-28); 0 restores the label-only cost. */
  flagPenaltyWeight?: number;
}

export interface LabelViewportOverflow {
  castleId: string;
  /** Pixels the greedy label extends past each viewport edge (>0). */
  leftPx: number;
  topPx: number;
  rightPx: number;
  bottomPx: number;
}

export interface LabelFlagOverlap {
  labelId: string;
  flagId: string;
  overlapAreaPx: number;
}

export interface LabelDensityAssessment {
  viewport: Viewport;
  fitZoom: number;
  /** Overlaps under the current castleLabelSide rule. */
  currentOverlaps: LabelOverlap[];
  /** Overlaps under the greedy prototype placement. */
  greedyOverlaps: LabelOverlap[];
  greedyPlacement: readonly { castleId: string; side: "above" | "below"; dxLogical: number }[];
  /** Smallest separation between any two greedy labels (screen px);
   *  the margin real text metrics may eat before labels touch. */
  greedyMinGapPx: number;
  /** Greedy labels extending past the viewport with the map origin at
   *  the viewport origin. The fit dimension is exact, so overflow
   *  there clips regardless of centring; the slack dimension may be
   *  absorbed by centring the map. */
  greedyViewportOverflow: LabelViewportOverflow[];
  /** Greedy labels covering another castle's flag (kamon) rectangle. */
  greedyFlagOverlaps: LabelFlagOverlap[];
}

// Mirrors TileMapRenderer label geometry; keep in sync if it changes.
export const LABEL_FONT_PX = 22;
export const LABEL_PADDING_X_PX = 5;
export const LABEL_HEIGHT_PX = 26;
export const LABEL_OFFSET_LOGICAL_PX = 34;
export const LABEL_TARGET_SCREEN_FONT_PX = 13;
/** Horizontal shifts (marker coordinates) the greedy prototype may use.
 *  16px granularity matters: at 23 castles on terrain B / 568x320 a
 *  32px-step grid leaves Yuki x Karasawayama colliding even at ±160,
 *  while 16px steps clear every label with max shift 80 (2026-12-28). */
export const LABEL_SHIFT_OPTIONS_LOGICAL_PX: readonly number[] = [
  -96, -80, -64, -48, -32, -16, 0, 16, 32, 48, 64, 80, 96,
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Zoom at which the whole tile grid fits the viewport (wide LOD). */
export function fitZoom(viewport: Viewport, columns: number, rows: number, tileSize: number): number {
  return Math.min(viewport.width / (columns * tileSize), viewport.height / (rows * tileSize));
}

function labelRect(
  castle: LabelCastle,
  tileSize: number,
  zoom: number,
  side: "above" | "below",
  dxLogical: number,
  labelScaleCap = 2.5,
  textWidthFactor = 1,
): LabelRect {
  const markerScale = clamp(0.5 / zoom, 1, 2.2);
  const labelScale = clamp(
    LABEL_TARGET_SCREEN_FONT_PX / (LABEL_FONT_PX * markerScale * Math.max(zoom, 0.05)),
    1,
    labelScaleCap,
  );
  const width =
    (castle.name.length * LABEL_FONT_PX * textWidthFactor + LABEL_PADDING_X_PX * 2) *
    markerScale *
    labelScale *
    zoom;
  const height = LABEL_HEIGHT_PX * markerScale * labelScale * zoom;
  const centreX = (castle.tile.x * tileSize + tileSize / 2) * zoom + dxLogical * markerScale * zoom;
  const anchorY =
    (castle.tile.y * tileSize + tileSize / 2) * zoom +
    (side === "above" ? -LABEL_OFFSET_LOGICAL_PX : LABEL_OFFSET_LOGICAL_PX) * markerScale * zoom;
  const top = side === "above" ? anchorY - height : anchorY;
  return {
    castleId: castle.id,
    name: castle.name,
    side,
    dxLogical,
    left: centreX - width / 2,
    top,
    right: centreX + width / 2,
    bottom: top + height,
  };
}

/** Flag rectangle in marker coordinates (TileMapRenderer.paintFlag:
 *  pole at x=14, flag fill x 15..41, y -30..-13). */
export const FLAG_RECT_LOGICAL = { left: 15, top: -30, right: 41, bottom: -13 } as const;

function flagRect(castle: LabelCastle, tileSize: number, zoom: number) {
  const markerScale = clamp(0.5 / zoom, 1, 2.2);
  const cx = (castle.tile.x * tileSize + tileSize / 2) * zoom;
  const cy = (castle.tile.y * tileSize + tileSize / 2) * zoom;
  const k = markerScale * zoom;
  return {
    castleId: castle.id,
    left: cx + FLAG_RECT_LOGICAL.left * k,
    top: cy + FLAG_RECT_LOGICAL.top * k,
    right: cx + FLAG_RECT_LOGICAL.right * k,
    bottom: cy + FLAG_RECT_LOGICAL.bottom * k,
  };
}

function rectGapPx(
  a: { left: number; top: number; right: number; bottom: number },
  b: { left: number; top: number; right: number; bottom: number },
): number {
  const dx = Math.max(b.left - a.right, a.left - b.right, 0);
  const dy = Math.max(b.top - a.bottom, a.top - b.bottom, 0);
  return Math.hypot(dx, dy);
}

export function labelOverlaps(rects: readonly LabelRect[]): LabelOverlap[] {
  const out: LabelOverlap[] = [];
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i];
      const b = rects[j];
      if (!a || !b) continue;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 0 && h > 0) {
        out.push({
          aId: a.castleId,
          bId: b.castleId,
          overlapWidthPx: w,
          overlapHeightPx: h,
          overlapAreaPx: w * h,
        });
      }
    }
  }
  return out.sort((x, y) => y.overlapAreaPx - x.overlapAreaPx);
}

const asCastleViews = (castles: readonly LabelCastle[], tileSize: number): CastleView[] =>
  castles.map((c) => ({
    id: c.id,
    name: c.name,
    region: "",
    position: { x: c.tile.x * tileSize + tileSize / 2, y: c.tile.y * tileSize + tileSize / 2 },
    tile: c.tile,
    initialOwnerClanId: "",
    castleStage: 1,
  }));

/**
 * Greedy placement: castles with the nearest neighbour first (most
 * constrained), each taking the side/shift with the least overlap area
 * against already-placed labels; ties prefer below, then smaller shift,
 * so unconstrained castles keep the current look. Deterministic.
 */
export function greedyLabelPlacement(
  castles: readonly LabelCastle[],
  tileSize: number,
  zoom: number,
  options: LabelDensityOptions = {},
): LabelRect[] {
  const shifts = options.shiftOptions ?? LABEL_SHIFT_OPTIONS_LOGICAL_PX;
  const views = asCastleViews(castles, tileSize);
  const nearestDist = (c: LabelCastle) =>
    Math.min(
      ...views
        .filter((v) => v.id !== c.id)
        .map((v) =>
          Math.hypot(v.position.x - (c.tile.x * tileSize + tileSize / 2),
            v.position.y - (c.tile.y * tileSize + tileSize / 2)),
        ),
    );
  const order = [...castles].sort(
    (a, b) => nearestDist(a) - nearestDist(b) || a.id.localeCompare(b.id),
  );
  const flagWeight = options.flagPenaltyWeight ?? 0.1;
  const flags = castles.map((c) => flagRect(c, tileSize, zoom));
  const flagCost = (rect: LabelRect) =>
    flagWeight *
    flags
      .filter((f) => f.castleId !== rect.castleId)
      .reduce((sum, f) => {
        const w = Math.min(rect.right, f.right) - Math.max(rect.left, f.left);
        const h = Math.min(rect.bottom, f.bottom) - Math.max(rect.top, f.top);
        return sum + (w > 0 && h > 0 ? w * h : 0);
      }, 0);
  const placed: LabelRect[] = [];
  for (const castle of order) {
    let best: { cost: number; rect: LabelRect } | undefined;
    for (const side of ["below", "above"] as const) {
      for (const dx of shifts) {
        const rect = labelRect(castle, tileSize, zoom, side, dx, options.labelScaleCap, options.textWidthFactor);
        const overlap = labelOverlaps([...placed, rect]).reduce(
          (sum, o) => sum + o.overlapAreaPx,
          0,
        );
        // Small penalties keep the default look unless it collides.
        const cost =
          overlap + flagCost(rect) + (side === "above" ? 0.01 : 0) + Math.abs(dx) * 0.001;
        if (!best || cost < best.cost) best = { cost, rect };
      }
    }
    if (best) placed.push(best.rect);
  }
  // Local-search refinement: re-choose each label against all others
  // (not only earlier placements) until no pass reduces total overlap.
  // Needed at 23 castles on terrain B / 568x320, where the one-pass
  // greedy leaves Karasawayama x Minowa colliding (2026-12-28).
  const byId = new Map(castles.map((c) => [c.id, c]));
  const totalOverlap = (rects: LabelRect[]) =>
    labelOverlaps(rects).reduce((sum, o) => sum + o.overlapAreaPx, 0) +
    rects.reduce((sum, r) => sum + flagCost(r), 0);
  for (let pass = 0; pass < 8 && totalOverlap(placed) > 0; pass++) {
    let improved = false;
    for (let i = 0; i < placed.length; i++) {
      const current = placed[i];
      const castle = current ? byId.get(current.castleId) : undefined;
      if (!current || !castle) continue;
      const others = placed.filter((_, j) => j !== i);
      let bestRect = current;
      let bestCost = totalOverlap(placed);
      for (const side of ["below", "above"] as const) {
        for (const dx of shifts) {
          const rect = labelRect(castle, tileSize, zoom, side, dx, options.labelScaleCap, options.textWidthFactor);
          const cost =
            totalOverlap([...others, rect]) +
            (side === "above" ? 0.01 : 0) +
            Math.abs(dx) * 0.001;
          if (cost < bestCost - 0.02) {
            bestCost = cost;
            bestRect = rect;
          }
        }
      }
      if (bestRect !== current) {
        placed[i] = bestRect;
        improved = true;
      }
    }
    if (!improved) break;
  }
  return placed;
}

export function assessLabelDensity(
  castles: readonly LabelCastle[],
  columns: number,
  rows: number,
  tileSize: number,
  viewports: readonly Viewport[],
  options: LabelDensityOptions = {},
): LabelDensityAssessment[] {
  const views = asCastleViews(castles, tileSize);
  return viewports.map((viewport) => {
    const zoom = fitZoom(viewport, columns, rows, tileSize);
    const current = castles.map((c) =>
      labelRect(c, tileSize, zoom, castleLabelSide(views, c.id), 0, options.labelScaleCap, options.textWidthFactor),
    );
    const greedy = greedyLabelPlacement(castles, tileSize, zoom, options);
    let minGap = Number.POSITIVE_INFINITY;
    for (let i = 0; i < greedy.length; i++) {
      for (let j = i + 1; j < greedy.length; j++) {
        const a = greedy[i];
        const b = greedy[j];
        if (a && b) minGap = Math.min(minGap, rectGapPx(a, b));
      }
    }
    const overflow: LabelViewportOverflow[] = [];
    for (const r of greedy) {
      const o = {
        castleId: r.castleId,
        leftPx: Math.max(0, -r.left),
        topPx: Math.max(0, -r.top),
        rightPx: Math.max(0, r.right - viewport.width),
        bottomPx: Math.max(0, r.bottom - viewport.height),
      };
      if (o.leftPx > 0 || o.topPx > 0 || o.rightPx > 0 || o.bottomPx > 0) overflow.push(o);
    }
    const flagOverlaps: LabelFlagOverlap[] = [];
    for (const r of greedy) {
      for (const c of castles) {
        if (c.id === r.castleId) continue;
        const f = flagRect(c, tileSize, zoom);
        const w = Math.min(r.right, f.right) - Math.max(r.left, f.left);
        const h = Math.min(r.bottom, f.bottom) - Math.max(r.top, f.top);
        if (w > 0 && h > 0) {
          flagOverlaps.push({ labelId: r.castleId, flagId: c.id, overlapAreaPx: w * h });
        }
      }
    }
    return {
      viewport,
      fitZoom: zoom,
      currentOverlaps: labelOverlaps(current),
      greedyOverlaps: labelOverlaps(greedy),
      greedyPlacement: greedy.map((r) => ({
        castleId: r.castleId,
        side: r.side,
        dxLogical: r.dxLogical,
      })),
      greedyMinGapPx: minGap,
      greedyViewportOverflow: overflow,
      greedyFlagOverlaps: flagOverlaps.sort((x, y) => y.overlapAreaPx - x.overlapAreaPx),
    };
  });
}
