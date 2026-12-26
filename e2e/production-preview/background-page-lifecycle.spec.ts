import { expect, test } from '@playwright/test';

const sizes = [
  { width: 844, height: 390, touch: true },
  { width: 1366, height: 768, touch: false },
] as const;

for (const size of sizes) {
  test(`page lifecycle pause ${String(size.width)}x${String(size.height)}`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height }, hasTouch: size.touch, isMobile: size.touch,
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await expect(page.getByRole('status').filter({ hasText: /^起動完了$/ })).toBeVisible();
    const controls = page.getByTestId('game-time-controls');
    const date = controls.locator('.game-time-date');
    const run = controls.getByRole('button', { name: '4倍速' });
    const pause = controls.getByRole('button', { name: '0倍速' });
    const activate = async (button: typeof run) => size.touch ? button.tap() : button.click();
    await activate(run);
    await expect(run).toHaveAttribute('aria-pressed', 'true');
    // Inject the browser lifecycle events without claiming a physical Safari
    // or navigation-cache test. A visible page must stop on pagehide alone.
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    const stoppedDate = await date.innerText();
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(1200);
    await expect(date).toHaveText(stoppedDate);
    await activate(run);
    await expect(run).toHaveAttribute('aria-pressed', 'true');
    await expect(date).not.toHaveText(stoppedDate);
    await activate(pause);
    expect(errors).toEqual([]);
    await context.close();
  });
}
