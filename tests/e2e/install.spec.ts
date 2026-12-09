import { test, expect } from '@playwright/test';

test('bienvenida: se muestra, se descarta, se reabre desde Ajustes y no vuelve con «No volver a mostrar»', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.documentElement.style.setProperty('--sab', '34px'));
  await expect(page.getByTestId('install-guide')).toBeVisible();
  await page.screenshot({ path: 'test-results/install-1.png' });
  const actions = (await page.locator('.install-actions').boundingBox())!;
  expect(actions.y + actions.height).toBeLessThanOrEqual(page.viewportSize()!.height - 34 + 1);

  await page.getByTestId('install-ok').click();
  await expect(page.getByTestId('install-guide')).toBeHidden();
  await page.getByTestId('tab-settings').click();
  await page.getByTestId('install-guide-button').click();
  await expect(page.getByTestId('install-guide')).toBeVisible();
  await page.getByTestId('install-never').click();
  await page.waitForTimeout(300);

  await page.reload();
  await expect(page.getByTestId('tabbar')).toBeVisible();
  await expect(page.getByTestId('install-guide')).toHaveCount(0);
});
