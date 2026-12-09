import { test, expect } from '@playwright/test';

test('estudio: responder, siguiente, recarga con persistencia, safe-area y truco', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('cycle')).toHaveText('Ciclo 1');
  await page.screenshot({ path: 'test-results/study-1-question.png' });

  const heading = await page.getByRole('heading').textContent();
  await page.getByTestId('option-0').click();
  await expect(page.getByTestId('feedback')).toBeVisible();
  await page.screenshot({ path: 'test-results/study-2-answered.png' });

  // Reload keeps the question and its answer.
  await page.reload();
  await expect(page.getByTestId('feedback')).toBeVisible();
  expect(await page.getByRole('heading').textContent()).toBe(heading);

  await page.getByTestId('next').click();
  await expect(page.getByTestId('feedback')).toHaveCount(0);
  expect(await page.getByRole('heading').textContent()).not.toBe(heading);

  // Hidden trick: 3 taps on the logo mark exactly one option.
  for (let i = 0; i < 3; i++) await page.getByTestId('logo').click();
  await expect(page.locator('.option.hint')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/study-3-hint.png' });
});

test('el botón Siguiente respeta el inset inferior y no queda tapado', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.documentElement.style.setProperty('--sab', '34px'));
  const vp = page.viewportSize()!;
  const box = (await page.getByTestId('next').boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height - 34);
  const content = (await page.getByTestId('content').boundingBox())!;
  expect(content.y + content.height).toBeLessThanOrEqual(box.y);
});
