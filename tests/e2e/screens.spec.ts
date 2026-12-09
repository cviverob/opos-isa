import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';

const SHOTS = 'tests/e2e/screenshots';
const INSETS = { '--sat': '47px', '--sab': '34px' };

async function setInsets(page: Page) {
  await page.evaluate((v) => {
    for (const [k, val] of Object.entries(v)) document.documentElement.style.setProperty(k, val);
  }, INSETS);
}

/** No horizontal overflow, and every interactive element is inside the visible area between the insets. */
async function expectNoOverflow(page: Page) {
  const vp = page.viewportSize()!;
  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    body: document.body.scrollWidth - document.body.clientWidth,
  }));
  expect(overflow.doc).toBeLessThanOrEqual(0);
  expect(overflow.body).toBeLessThanOrEqual(0);
  const boxes = await page.locator('button:visible, [role="radio"]:visible, [role="tab"]:visible, input:visible').evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { name: (e.getAttribute('data-testid') ?? e.textContent ?? '').slice(0, 30), x: r.x, y: r.y, w: r.width, h: r.height, scrolls: !!e.closest('.study-content, .panel-content, .joke-body, .install-body, .confirm-dialog') };
    }),
  );
  for (const b of boxes) {
    if (b.w === 0 && b.h === 0) continue;
    expect(b.x, b.name).toBeGreaterThanOrEqual(0);
    expect(b.x + b.w, b.name).toBeLessThanOrEqual(vp.width + 0.5);
    // Large type: content scrolls inside its panel, so only fixed chrome must sit above the inset.
    if (!b.scrolls) expect(b.y + b.h, b.name).toBeLessThanOrEqual(vp.height - 34 + 0.5);
  }
}

for (const scheme of ['light', 'dark'] as const) {
  test(`capturas y sin desbordes de cada pantalla (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/');
    await expect(page.getByTestId('cycle')).toHaveText('Ciclo 1');
    await setInsets(page);
    await expectNoOverflow(page);
    await page.screenshot({ path: `${SHOTS}/${scheme}-1-study.png` });

    await page.getByTestId('option-1').click();
    await expect(page.getByTestId('feedback')).toBeVisible();
    await expectNoOverflow(page);
    await page.screenshot({ path: `${SHOTS}/${scheme}-2-answered.png` });

    await page.getByTestId('tab-stats').click();
    await expect(page.getByTestId('stat-seen-value')).toHaveText('1 / 300');
    await expectNoOverflow(page);
    await page.screenshot({ path: `${SHOTS}/${scheme}-3-stats.png` });

    await page.getByTestId('tab-settings').click();
    await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
    await expectNoOverflow(page);
    await page.screenshot({ path: `${SHOTS}/${scheme}-4-settings.png` });

    await page.getByTestId('reset-button').click();
    await expect(page.getByTestId('reset-confirm')).toBeVisible();
    await expectNoOverflow(page);
    await page.screenshot({ path: `${SHOTS}/${scheme}-5-confirm.png` });
    await page.getByTestId('reset-cancel').click();

    // The tab bar owns the bottom inset: it ends exactly above the home indicator area.
    const bar = (await page.getByTestId('tabbar').boundingBox())!;
    expect(bar.y + bar.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    // Top header content is below the status bar inset.
    const h = (await page.getByRole('heading', { name: 'Ajustes' }).boundingBox())!;
    expect(h.y).toBeGreaterThanOrEqual(47);
  });
}

test('joke dialog en claro y oscuro sin desbordes', async ({ page }) => {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/');
    await page.evaluate(() => indexedDB.databases().then((dbs) => dbs.forEach((d) => d.name && indexedDB.deleteDatabase(d.name))));
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    for (let i = 0; i < 5; i++) {
      for (let t = 0; t < 3; t++) await page.getByTestId('logo').click();
      await page.locator('.option.hint').click();
      if (i < 4) await page.getByTestId('next').click();
    }
    await expect(page.getByRole('dialog')).toBeVisible();
    await setInsets(page);
    await expectNoOverflow(page);
    await page.screenshot({ path: `${SHOTS}/${scheme}-6-joke.png` });
  }
});

test('persistencia: respuesta en curso, ajustes y estadísticas sobreviven a la recarga', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('cycle')).toHaveText('Ciclo 1');
  const heading = await page.getByRole('heading').first().textContent();
  await page.getByTestId('option-2').click();
  await page.getByTestId('tab-settings').click();
  await page.getByTestId('theme-light').click();
  await page.getByTestId('shuffle-switch').uncheck();
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByTestId('tab-settings').click();
  await expect(page.getByTestId('shuffle-switch')).not.toBeChecked();
  await page.getByTestId('tab-study').click();
  await expect(page.getByTestId('feedback')).toBeVisible();
  expect(await page.getByRole('heading').first().textContent()).toBe(heading);
  await page.getByTestId('tab-stats').click();
  await expect(page.getByTestId('stat-seen-value')).toHaveText('1 / 300');
});
