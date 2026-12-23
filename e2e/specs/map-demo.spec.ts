import { expect, test } from '@playwright/test';

// AK map standalone demo (12/27 playtest fallback). CJ integration may replace this.
test('map demo boots and renders a canvas at smartphone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map-demo.html');
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.locator('#panel')).toContainText('マップ試遊デモ');
  await page.waitForFunction(
    () => (window as unknown as { __mapDemoReady?: boolean }).__mapDemoReady === true,
  );
  const zoom = () =>
    page.evaluate(() => (window as unknown as { __mapDemoZoom?: number }).__mapDemoZoom ?? 0);
  const initial = await zoom();
  await page.locator('#zoom-in').click();
  expect(await zoom()).toBeGreaterThan(initial);
  await page.locator('#zoom-reset').click();
  expect(await zoom()).toBeCloseTo(initial, 5);
});
