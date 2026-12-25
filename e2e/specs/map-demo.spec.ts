import { expect, test } from '@playwright/test';

// AK map standalone demo (12/27 playtest fallback). CJ integration may replace this.
// Landscape-first on every device (user instruction 2026-12-23).
test('map demo boots landscape, zoom buttons work, close castles tap correctly', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/map-demo.html');
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.locator('#panel')).toContainText('マップ試遊デモ');
  await expect(page.locator('#rotate-hint')).toBeHidden();
  await page.waitForFunction(
    () => (window as unknown as { __mapDemoReady?: boolean }).__mapDemoReady === true,
  );
  // Regression (CJ 2026-12-24 08:15): at the smallest landscape size the
  // legend must clear the bottom panel for the initial guidance too (not
  // only after a castle is selected), keep clear of the zoom column, and
  // scroll internally down to the source note.
  await page.setViewportSize({ width: 568, height: 320 });
  await page.locator('#legend-toggle').click();
  await expect(page.locator('#legend')).toBeVisible();
  const initialLegendBox = await page.locator('#legend').boundingBox();
  const initialPanelBox = await page.locator('#panel').boundingBox();
  const initialZoomBox = await page.locator('#zoom-controls').boundingBox();
  expect(initialLegendBox).not.toBeNull();
  expect(initialPanelBox).not.toBeNull();
  expect(initialZoomBox).not.toBeNull();
  if (initialLegendBox && initialPanelBox && initialZoomBox) {
    expect(initialLegendBox.y + initialLegendBox.height).toBeLessThanOrEqual(initialPanelBox.y);
    expect(initialLegendBox.x + initialLegendBox.width).toBeLessThanOrEqual(initialZoomBox.x);
  }
  await page.locator('#legend').evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect(page.locator('#legend .note')).toContainText('Natural Earth');
  // Provenance links (CJ 2026-12-24 18:15): official source pages only,
  // opened in a new tab; nothing is fetched until tapped.
  const sourceLinks = page.locator('#legend .note a');
  await expect(sourceLinks).toHaveCount(2);
  await expect(sourceLinks.nth(0)).toHaveAttribute(
    'href', 'https://www.naturalearthdata.com/about/terms-of-use/');
  await expect(sourceLinks.nth(1)).toHaveAttribute(
    'href', 'https://maps.gsi.go.jp/development/ichiran.html');
  await expect(sourceLinks.nth(0)).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(page.locator('#panel')).toContainText('マップ試遊デモ');
  await page.locator('#legend-toggle').click();
  await expect(page.locator('#legend')).toBeHidden();
  await page.setViewportSize({ width: 844, height: 390 });

  const zoom = () =>
    page.evaluate(() => (window as unknown as { __mapDemoZoom?: number }).__mapDemoZoom ?? 0);
  // Resize is async (CJ 2026-12-25): wait until the fit zoom for the
  // restored 844x390 viewport is published before reading it, instead of
  // racing the stale 568x320 value. Test-only wait; runtime unchanged.
  await expect.poll(zoom).toBeCloseTo(390 / 1856, 5);
  const initial = await zoom();
  await page.locator('#zoom-in').click();
  expect(await zoom()).toBeGreaterThan(initial);
  await page.locator('#zoom-reset').click();
  await expect.poll(zoom).toBeCloseTo(initial, 5);

  // Regression (CJ reproduction 2026-12-23): at wide zoom the >=48px hit
  // squares of Kaizu/Katsurao overlap; tapping Kaizu centre must select
  // Kaizu, not Katsurao, and vice versa.
  const tapCastle = async (id: string) => {
    // Let camera/layout settle after resize/reset before reading coords.
    await page.evaluate(
      () => new Promise<void>((r) => { requestAnimationFrame(() => { requestAnimationFrame(() => { r(); }); }); }),
    );
    const pos = await page.evaluate(
      (castleId) =>
        (window as unknown as {
          __mapDemoCastleClientPos?: (i: string) => { x: number; y: number } | undefined;
        }).__mapDemoCastleClientPos?.(castleId),
      id,
    );
    expect(pos).toBeDefined();
    if (pos) await page.mouse.click(pos.x, pos.y);
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { __mapDemoSelected?: string }).__mapDemoSelected,
        ),
      )
      .toBe(id);
  };
  await tapCastle('castle_kaizu');
  await expect(page.locator('#panel')).toContainText('海津城');
  await tapCastle('castle_katsurao');
  await expect(page.locator('#panel')).toContainText('葛尾城');

  // Portrait: rotate guidance appears, selection survives rotation.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#rotate-hint')).toBeVisible();
  await expect(page.locator('#panel')).toContainText('葛尾城');

  // Regression: legend and rotate hint share the slot under the toggle in
  // portrait; opening the legend must hide the hint (no overlap), and
  // closing it must bring the hint back.
  await page.locator('#legend-toggle').click();
  await expect(page.locator('#legend')).toBeVisible();
  await expect(page.locator('#legend')).toContainText('地形');
  await expect(page.locator('#rotate-hint')).toBeHidden();
  // Regression (CJ repro 2026-12-23 22:50): at 390px portrait the legend
  // right edge (344px) overlapped the zoom column (starts 330px).
  const legendBox = await page.locator('#legend').boundingBox();
  const zoomBox = await page.locator('#zoom-controls').boundingBox();
  expect(legendBox).not.toBeNull();
  expect(zoomBox).not.toBeNull();
  if (legendBox && zoomBox) {
    expect(legendBox.x + legendBox.width).toBeLessThanOrEqual(zoomBox.x);
  }
  await page.locator('#legend-toggle').click();
  await expect(page.locator('#legend')).toBeHidden();
  await expect(page.locator('#rotate-hint')).toBeVisible();

  // Regression (CJ repro 2026-12-24 07:15): Kaizu -> Katsurao -> Kaizu,
  // rotate 390x844 -> 320x568 -> 568x320, then open the legend. The HTML
  // legend click must not leak into castle selection (was: Kasugayama),
  // and the legend must not overlap the bottom castle panel at 568x320.
  await page.setViewportSize({ width: 844, height: 390 });
  await tapCastle('castle_kaizu');
  await tapCastle('castle_katsurao');
  await tapCastle('castle_kaizu');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.setViewportSize({ width: 568, height: 320 });
  await page.locator('#legend-toggle').click();
  await expect(page.locator('#legend')).toBeVisible();
  await expect(page.locator('#panel')).toContainText('海津城');
  const legendBox2 = await page.locator('#legend').boundingBox();
  const panelBox = await page.locator('#panel').boundingBox();
  expect(legendBox2).not.toBeNull();
  expect(panelBox).not.toBeNull();
  if (legendBox2 && panelBox) {
    expect(legendBox2.y + legendBox2.height).toBeLessThanOrEqual(panelBox.y);
  }
  await page.locator('#legend-toggle').click();
  await expect(page.locator('#legend')).toBeHidden();
  // Escape closes the legend (keyboard parity with CJ integrated build),
  // returns focus to the toggle, and leaves the selection untouched.
  await page.locator('#legend-toggle').click();
  await expect(page.locator('#legend')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#legend')).toBeHidden();
  await expect(page.locator('#legend-toggle')).toBeFocused();
  await expect(page.locator('#legend-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#panel')).toContainText('海津城');
  // Zoom buttons are HTML too: using them must not change selection.
  await page.locator('#zoom-in').click();
  await page.locator('#zoom-out').click();
  await page.locator('#zoom-reset').click();
  await expect(page.locator('#panel')).toContainText('海津城');
});

// Castle SVG failure must not blank the fallback demo: the panel explains
// the missing art while flags/names/selection keep working.
test('map demo warns and stays usable when castle SVGs fail to load', async ({ page }) => {
  await page.route('**/castle_stage_*.svg*', (route) => route.abort());
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/map-demo.html');
  await page.waitForFunction(
    () => (window as unknown as { __mapDemoReady?: boolean }).__mapDemoReady === true,
  );
  await expect(page.locator('#panel')).toContainText('城画像の一部を読み込めませんでした');
  await expect(page.locator('canvas')).toBeVisible();
  const pos = await page.evaluate(() =>
    (window as unknown as {
      __mapDemoCastleClientPos?: (i: string) => { x: number; y: number } | undefined;
    }).__mapDemoCastleClientPos?.('castle_kaizu'),
  );
  expect(pos).toBeDefined();
  if (pos) await page.mouse.click(pos.x, pos.y);
  await expect(page.locator('#panel')).toContainText('海津城');
});

// Regression harness (CJ 2026-12-25 00:15): at 568x320 fit-to-map the
// Kaizu/Katsurao centres are only ~14 screen px apart (81.6 logical px at
// zoom ~0.172) and a touch tap Kaizu -> Katsurao could not select Katsurao
// until zooming in once; cause not yet identified. Nearest-castle picking
// is unit-tested, so this exercises the real touch path at that exact size.
// AK env has no chromium_headless_shell; CJ to run and report pass/fail.
test('map demo 568x320 touch taps switch Kaizu/Katsurao at fit zoom', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('/map-demo.html');
  await page.waitForFunction(
    () => (window as unknown as { __mapDemoReady?: boolean }).__mapDemoReady === true,
  );
  // Diagnostics (AK 2026-12-25 06:45 static analysis): at fit zoom the
  // hit half-extent is ~140 logical px, so only the Kaizu/Katsurao pair
  // overlaps at either centre (Fukashi is 144px away in x), Phaser
  // topOnly delivers down+up to the top container, and that handler picks
  // the nearest castle — no code path explains the CJ repro. Remaining
  // suspects are stale tap coordinates after resize, an HTML overlay on
  // top of the tap point, or the touch event path itself. Assert the
  // first two away here so a failure isolates the touch path: centres
  // ~14px apart at fit zoom, and the canvas is the top element at both.
  const diag = await page.evaluate(() => {
    const w = window as unknown as {
      __mapDemoZoom?: number;
      __mapDemoCastleClientPos?: (i: string) => { x: number; y: number } | undefined;
    };
    const kaizu = w.__mapDemoCastleClientPos?.('castle_kaizu');
    const katsurao = w.__mapDemoCastleClientPos?.('castle_katsurao');
    const topAt = (p?: { x: number; y: number }) =>
      p ? document.elementFromPoint(p.x, p.y)?.tagName : undefined;
    return {
      zoom: w.__mapDemoZoom, kaizu, katsurao,
      dist: kaizu && katsurao ? Math.hypot(kaizu.x - katsurao.x, kaizu.y - katsurao.y) : undefined,
      topKaizu: topAt(kaizu), topKatsurao: topAt(katsurao),
    };
  });
  expect(diag.zoom).toBeCloseTo(320 / 1856, 3);
  expect(diag.dist).toBeGreaterThan(10);
  expect(diag.dist).toBeLessThan(20);
  expect(diag.topKaizu).toBe('CANVAS');
  expect(diag.topKatsurao).toBe('CANVAS');
  const tapCastle = async (id: string) => {
    await page.evaluate(
      () => new Promise<void>((r) => { requestAnimationFrame(() => { requestAnimationFrame(() => { r(); }); }); }),
    );
    const pos = await page.evaluate(
      (castleId) =>
        (window as unknown as {
          __mapDemoCastleClientPos?: (i: string) => { x: number; y: number } | undefined;
        }).__mapDemoCastleClientPos?.(castleId),
      id,
    );
    expect(pos).toBeDefined();
    if (pos) await page.touchscreen.tap(pos.x, pos.y);
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { __mapDemoSelected?: string }).__mapDemoSelected,
        ),
      )
      .toBe(id);
  };
  await tapCastle('castle_kaizu');
  await tapCastle('castle_katsurao');
  await tapCastle('castle_kaizu');
  await context.close();
});

// Companion to the touch harness above: same 568x320 fit zoom with mouse
// clicks. Mouse pass + touch fail isolates the touch path; both failing
// points at size/coordinate handling instead.
test('map demo 568x320 mouse clicks switch Kaizu/Katsurao at fit zoom', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto('/map-demo.html');
  await page.waitForFunction(
    () => (window as unknown as { __mapDemoReady?: boolean }).__mapDemoReady === true,
  );
  const clickCastle = async (id: string) => {
    await page.evaluate(
      () => new Promise<void>((r) => { requestAnimationFrame(() => { requestAnimationFrame(() => { r(); }); }); }),
    );
    const pos = await page.evaluate(
      (castleId) =>
        (window as unknown as {
          __mapDemoCastleClientPos?: (i: string) => { x: number; y: number } | undefined;
        }).__mapDemoCastleClientPos?.(castleId),
      id,
    );
    expect(pos).toBeDefined();
    if (pos) await page.mouse.click(pos.x, pos.y);
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { __mapDemoSelected?: string }).__mapDemoSelected,
        ),
      )
      .toBe(id);
  };
  await clickCastle('castle_kaizu');
  await clickCastle('castle_katsurao');
  await clickCastle('castle_kaizu');
});

// Four device classes, landscape-first (user instruction 2026-12-25 08:20,
// CJ 08:15 frame): smartphone 568x320/844x390 are covered above; this adds
// tablet 1024x768 (touch), laptop 1366x768 and desktop 1920x1080 (mouse)
// for the standalone fallback demo. Representative viewports only, not a
// minimum spec or a real-device result. CJ verified the integrated v16 at
// these sizes; the standalone demo still needs the same pass, so AK env
// (no chromium_headless_shell) leaves execution to CJ.
const LANDSCAPE_DEVICES = [
  { label: 'tablet 1024x768 touch', width: 1024, height: 768, touch: true },
  { label: 'laptop 1366x768 mouse', width: 1366, height: 768, touch: false },
  { label: 'desktop 1920x1080 mouse', width: 1920, height: 1080, touch: false },
] as const;

for (const device of LANDSCAPE_DEVICES) {
  test(`map demo landscape ${device.label}: no overlap, castle taps switch`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: device.width, height: device.height },
      hasTouch: device.touch,
      isMobile: device.touch,
    });
    const page = await context.newPage();
    await page.goto('/map-demo.html');
    await page.waitForFunction(
      () => (window as unknown as { __mapDemoReady?: boolean }).__mapDemoReady === true,
    );
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.locator('#rotate-hint')).toBeHidden();
    // No horizontal page overflow at any device class.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    // Legend opens clear of the bottom panel and the zoom column.
    await page.locator('#legend-toggle').click();
    await expect(page.locator('#legend')).toBeVisible();
    const legendBox = await page.locator('#legend').boundingBox();
    const panelBox = await page.locator('#panel').boundingBox();
    const zoomBox = await page.locator('#zoom-controls').boundingBox();
    expect(legendBox).not.toBeNull();
    expect(panelBox).not.toBeNull();
    expect(zoomBox).not.toBeNull();
    if (legendBox && panelBox && zoomBox) {
      expect(legendBox.y + legendBox.height).toBeLessThanOrEqual(panelBox.y);
      expect(legendBox.x + legendBox.width).toBeLessThanOrEqual(zoomBox.x);
    }
    await page.locator('#legend-toggle').click();
    await expect(page.locator('#legend')).toBeHidden();
    // Castle selection switches both ways with the device input method.
    const tapCastle = async (id: string) => {
      await page.evaluate(
        () => new Promise<void>((r) => { requestAnimationFrame(() => { requestAnimationFrame(() => { r(); }); }); }),
      );
      const pos = await page.evaluate(
        (castleId) =>
          (window as unknown as {
            __mapDemoCastleClientPos?: (i: string) => { x: number; y: number } | undefined;
          }).__mapDemoCastleClientPos?.(castleId),
        id,
      );
      expect(pos).toBeDefined();
      if (pos && device.touch) await page.touchscreen.tap(pos.x, pos.y);
      if (pos && !device.touch) await page.mouse.click(pos.x, pos.y);
      await expect
        .poll(() =>
          page.evaluate(
            () => (window as unknown as { __mapDemoSelected?: string }).__mapDemoSelected,
          ),
        )
        .toBe(id);
    };
    await tapCastle('castle_kaizu');
    await expect(page.locator('#panel')).toContainText('海津城');
    await tapCastle('castle_katsurao');
    await expect(page.locator('#panel')).toContainText('葛尾城');
    await context.close();
  });
}
