export interface CameraBounds { x: number; y: number; width: number; height: number }

/**
 * Camera bounds that centre the map when the viewport (in world units at
 * the current zoom) is larger than the map on an axis: that axis gets
 * equal padding on both sides so the map is not stuck to the left/top
 * edge (CJ prototype verified 2026-12-25: 568x320 margins 152/152).
 * Axes where the map is larger keep the exact map bounds. Zoom, terrain,
 * castle coordinates and game rules are untouched.
 */
export function centredCameraBounds(
  logicalWidth: number,
  logicalHeight: number,
  viewWidth: number,
  viewHeight: number,
  zoom: number,
): CameraBounds {
  const padX = Math.max(0, (viewWidth / zoom - logicalWidth) / 2);
  const padY = Math.max(0, (viewHeight / zoom - logicalHeight) / 2);
  return {
    x: padX === 0 ? 0 : -padX,
    y: padY === 0 ? 0 : -padY,
    width: logicalWidth + padX * 2,
    height: logicalHeight + padY * 2,
  };
}
