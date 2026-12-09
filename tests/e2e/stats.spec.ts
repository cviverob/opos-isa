import { test, expect } from '@playwright/test';

test('navegación y estadísticas tras responder, con safe-area inferior', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.documentElement.style.setProperty('--sab', '34px'));
  await page.getByTestId('option-0').click();
  await page.getByTestId('tab-stats').click();
  await expect(page.getByRole('heading', { name: 'Estadísticas' })).toBeVisible();
  await expect(page.getByTestId('stat-seen-value')).toHaveText('1 / 300');
  await page.screenshot({ path: 'test-results/stats-1.png' });

  const vp = page.viewportSize()!;
  for (const t of ['study', 'stats', 'settings']) {
    const box = (await page.getByTestId(`tab-${t}`).boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height - 34);
  }
  await page.getByTestId('tab-study').click();
  const next = (await page.getByTestId('next').boundingBox())!;
  const tabs = (await page.getByTestId('tabbar').boundingBox())!;
  expect(next.y + next.height).toBeLessThanOrEqual(tabs.y);
  await page.screenshot({ path: 'test-results/stats-2-study-tabs.png' });
});
