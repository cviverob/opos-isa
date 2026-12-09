import { test, expect } from '@playwright/test';

test('carga la pantalla inicial y guarda captura', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Opos Isa' })).toBeVisible();
  await page.screenshot({ path: 'test-results/smoke.png' });
});
