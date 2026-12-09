import { test, expect } from './fixtures';

test('error de carga: aviso con Reintentar y recuperación', async ({ page }) => {
  let fail = true;
  await page.route('**/questions.json', (route) => (fail ? route.fulfill({ status: 500, body: 'x' }) : route.continue()));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('No se han podido cargar');
  await page.screenshot({ path: 'test-results/error-1-load.png' });
  fail = false;
  await page.getByTestId('retry').click();
  await expect(page.getByTestId('content')).toBeVisible();
});

test('almacenamiento bloqueado (modo privado): aviso y la app sigue funcionando', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
    Storage.prototype.setItem = () => { throw new Error('QuotaExceededError'); };
  });
  await page.goto('/');
  await expect(page.getByTestId('storage-warning')).toBeVisible();
  await page.screenshot({ path: 'test-results/error-2-private.png' });
  await page.getByTestId('option-0').click();
  await expect(page.getByTestId('feedback')).toBeVisible();
  await page.getByRole('button', { name: 'Entendido' }).click();
  await expect(page.getByTestId('storage-warning')).toHaveCount(0);
});

test('sin zoom ni selección accidental; inputs/botones >= 44px', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('meta[name=viewport]')).toHaveAttribute('content', /maximum-scale=1/);
  const sel = await page.getByTestId('logo').evaluate((e) => getComputedStyle(e).userSelect);
  expect(sel).toBe('none');
  for (const id of ['option-0', 'tab-study', 'tab-stats', 'tab-settings']) {
    const box = await page.getByTestId(id).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
});

test('prefers-reduced-motion desactiva animaciones', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const name = await page.locator('.study-content > *').first().evaluate((e) => getComputedStyle(e).animationName);
  expect(name).toBe('none');
});
