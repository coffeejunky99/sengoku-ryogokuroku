import { expect, test } from '@playwright/test';

test('normal map resizes without ResizeObserver and preserves selection', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'ResizeObserver', { value: undefined, configurable: true });
  });
  await page.goto('/');
  await expect(page.getByText('起動完了', { exact: true })).toBeVisible();
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveCount(1);
  await canvas.scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise<void>(resolve => { requestAnimationFrame(() => { requestAnimationFrame(() => { resolve(); }); }); }));
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error('normal map is missing');
  await page.mouse.click(bounds.x + bounds.width / 2 + (720 - 800) * .75, bounds.y + bounds.height / 2 + (430 - 600) * .75);
  const selected = page.getByTestId('selected-castle-panel');
  await expect(selected.getByRole('heading', { name: '海津城' })).toBeVisible();
  const originalWidth = await canvas.evaluate(el => el.clientWidth);
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect.poll(() => canvas.evaluate(el => el.clientWidth)).toBeGreaterThan(originalWidth);
  await expect(selected.getByRole('heading', { name: '海津城' })).toBeVisible();
  expect(errors).toEqual([]);
});
