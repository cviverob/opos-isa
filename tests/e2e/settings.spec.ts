import { test, expect } from '@playwright/test';

test('ajustes: tema persistente, mezcla y reinicio con confirmación', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.documentElement.style.setProperty('--sab', '34px'));
  await page.getByTestId('option-0').click();
  await page.getByTestId('tab-settings').click();
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  await page.screenshot({ path: 'test-results/settings-1.png' });

  await page.getByTestId('theme-dark').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0d1b1a');
  await page.screenshot({ path: 'test-results/settings-2-dark.png' });
  await page.getByTestId('shuffle-switch').uncheck();
  await page.waitForTimeout(300); // let the async IndexedDB write land before reloading

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByTestId('tab-settings').click();
  await expect(page.getByTestId('shuffle-switch')).not.toBeChecked();

  await page.getByTestId('reset-button').click();
  await page.screenshot({ path: 'test-results/settings-3-confirm.png' });
  await page.getByTestId('reset-confirm').click();
  await expect(page.getByTestId('reset-done')).toBeVisible();
  await page.getByTestId('tab-stats').click();
  await expect(page.getByTestId('stat-seen-value')).toHaveText('0 / 300');
  await page.getByTestId('tab-settings').click();
  await expect(page.getByTestId('theme-dark')).toHaveAttribute('aria-checked', 'true');
  const box = (await page.getByTestId('tabbar').boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
});
