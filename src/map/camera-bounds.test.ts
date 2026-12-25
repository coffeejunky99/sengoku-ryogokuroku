import { describe, expect, it } from 'vitest';

import { centredCameraBounds } from './camera-bounds';

// Map logical size of the playtest tile map.
const W = 1536;
const H = 1856;

describe('centredCameraBounds', () => {
  it('pads left/right equally when the view is wider than the map (568x320 fit)', () => {
    const zoom = 320 / H;
    const b = centredCameraBounds(W, H, 568, 320, zoom);
    // CJ measured margins 152/152 CSS px at this size.
    expect(-b.x * zoom).toBeCloseTo(152, 0);
    expect((b.x + b.width - W) * zoom).toBeCloseTo(152, 0);
    expect(b.y).toBe(0);
    expect(b.height).toBe(H);
  });

  it('matches CJ margins at tablet/laptop/desktop fit sizes', () => {
    const cases = [
      { vw: 1024, vh: 768, margin: 194 },
      { vw: 1366, vh: 768, margin: 365 },
      { vw: 1920, vh: 1080, margin: 513 },
    ];
    for (const c of cases) {
      const zoom = Math.min(c.vw / W, c.vh / H);
      const b = centredCameraBounds(W, H, c.vw, c.vh, zoom);
      expect(-b.x * zoom).toBeCloseTo(c.margin, 0);
      expect((b.x + b.width - W) * zoom).toBeCloseTo(c.margin, 0);
    }
  });

  it('keeps exact map bounds when zoomed in past the map size', () => {
    expect(centredCameraBounds(W, H, 844, 390, 1)).toEqual({
      x: 0, y: 0, width: W, height: H,
    });
  });

  it('pads top/bottom equally in a tall portrait view', () => {
    const zoom = 390 / W;
    const b = centredCameraBounds(W, H, 390, 844, zoom);
    expect(b.x).toBe(0);
    expect(-b.y).toBeGreaterThan(0);
    expect(b.y + b.height - H).toBeCloseTo(-b.y, 10);
  });
});
