import { test, expect } from '@playwright/test';

test('chiste a los 5 aciertos: diálogo, recarga pendiente, cierre y safe-area', async ({ page }) => {
  await page.goto('/');
  for (let i = 0; i < 5; i++) {
    for (let t = 0; t < 3; t++) await page.getByTestId('logo').click();
    await page.locator('.option.hint').click();
    if (i < 4) await page.getByTestId('next').click();
  }
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({ path: 'test-results/joke-1-dialog.png' });
  const text = await page.getByTestId('joke-text').textContent();

  await page.reload();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.getByTestId('joke-text').textContent()).toBe(text);

  await page.evaluate(() => document.documentElement.style.setProperty('--sab', '34px'));
  const vp = page.viewportSize()!;
  const box = (await page.getByTestId('joke-close').boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height - 34);

  await page.getByTestId('joke-close').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('feedback')).toHaveCount(0);
  await page.waitForTimeout(500); // let the IndexedDB writes finish before reloading
  await page.reload();
  await expect(page.getByTestId('content')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
