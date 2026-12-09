import { test, expect } from '@playwright/test';

test('PWA: manifest enlazado, SW activo y app funciona sin red tras la primera carga', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByTestId('cycle')).toHaveText('Ciclo 1');
  expect(await page.locator('link[rel="manifest"]').getAttribute('href')).toMatch(/manifest\.webmanifest$/);
  expect(await page.locator('link[rel="apple-touch-icon"]').count()).toBe(1);

  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  // Esperar a que el SW tenga el precache completo.
  await expect.poll(async () => page.evaluate(async () => {
    const keys = await caches.keys();
    let n = 0;
    for (const k of keys) n += (await (await caches.open(k)).keys()).length;
    return n;
  }), { timeout: 15000 }).toBeGreaterThan(20);

  await page.reload(); // ya controlada por el SW
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('cycle')).toHaveText('Ciclo 1');
  await page.getByTestId('option-0').click();
  await expect(page.getByTestId('feedback')).toBeVisible();
  await page.screenshot({ path: 'test-results/offline-1.png' });
  for (const url of ['manifest.webmanifest', 'icons/icon-192.png', 'jokes.json', 'questions.json']) {
    const ok = await page.evaluate(async (u) => (await fetch(u)).ok, url);
    expect(ok, url).toBe(true);
  }
});
