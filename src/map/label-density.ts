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
}

export interface LabelDensityAssessment {
  viewport: Viewport;
  fitZoom: number;
  /** Overlaps under the current castleLabelSide rule. */
  currentOverlaps: LabelOverlap[];
  /** Overlaps under the greedy prototype placement. */
  greedyOverlaps: LabelOverlap[];
  greedyPlacement: readonly { castleId: string; side: "above" | "below"; dxLogical: number }[];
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
): LabelRect {
  const markerScale = clamp(0.5 / zoom, 1, 2.2);
  const labelScale = clamp(
    LABEL_TARGET_SCREEN_FONT_PX / (LABEL_FONT_PX * markerScale * Math.max(zoom, 0.05)),
    1,
    labelScaleCap,
  );
  const width =
    (castle.name.length * LABEL_FONT_PX + LABEL_PADDING_X_PX * 2) * markerScale * labelScale * zoom;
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
  const placed: LabelRect[] = [];
  for (const castle of order) {
    let best: { cost: number; rect: LabelRect } | undefined;
    for (const side of ["below", "above"] as const) {
      for (const dx of shifts) {
        const rect = labelRect(castle, tileSize, zoom, side, dx, options.labelScaleCap);
        const overlap = labelOverlaps([...placed, rect]).reduce(
          (sum, o) => sum + o.overlapAreaPx,
          0,
        );
        // Small penalties keep the default look unless it collides.
        const cost = overlap + (side === "above" ? 0.01 : 0) + Math.abs(dx) * 0.001;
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
    labelOverlaps(rects).reduce((sum, o) => sum + o.overlapAreaPx, 0);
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
          const rect = labelRect(castle, tileSize, zoom, side, dx, options.labelScaleCap);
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
      labelRect(c, tileSize, zoom, castleLabelSide(views, c.id), 0, options.labelScaleCap),
    );
    const greedy = greedyLabelPlacement(castles, tileSize, zoom, options);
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
    };
  });
}
