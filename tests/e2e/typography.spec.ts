import { test as base, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const SHOTS = 'tests/e2e/screenshots';
const SIZES = [
  { name: '390', width: 390, height: 844 },
  { name: '320', width: 320, height: 568 },
];

async function insets(page: Page) {
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--sat', '20px');
    document.documentElement.style.setProperty('--sab', '20px');
  });
}

async function noClip(page: Page, label: string) {
  const r = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    clipped: Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .filter((e) => e.offsetParent !== null && !e.closest('[class*="-body"], [class*="-content"]'))
      .filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible')
      .map((e) => e.className),
    small: Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .filter((e) => e.childNodes.length && Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim()))
      .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16 && e.offsetParent !== null)
      .map((e) => e.className + ':' + getComputedStyle(e).fontSize),
    tight: Array.from(document.querySelectorAll<HTMLElement>('button, [role=radio]'))
      .filter((e) => e.offsetParent !== null && e.getBoundingClientRect().height < 44)
      .map((e) => e.className),
  }));
  expect(r.doc, label).toBeLessThanOrEqual(0);
  expect(r.small, label).toEqual([]);
  expect(r.tight, label).toEqual([]);
}

for (const sz of SIZES) {
  base.describe(`tipografía grande ${sz.name}`, () => {
    base.use({ viewport: { width: sz.width, height: sz.height } });

    base(`pantallas sin desbordes ni texto pequeño`, async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true, configurable: true }));
      await page.goto('/');
      await expect(page.getByTestId('cycle')).toBeVisible();
      await insets(page);
      // Scale checks on the study screen.
      const q = await page.locator('.question-text').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      const o = await page.locator('.option-text').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      const tab = await page.getByTestId('tab-stats').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      expect(q).toBeGreaterThanOrEqual(24);
      expect(o).toBeGreaterThanOrEqual(22);
      expect(tab).toBeGreaterThanOrEqual(16);
      await noClip(page, 'study');
      await page.screenshot({ path: `${SHOTS}/type-${sz.name}-1-study.png` });

      await page.getByTestId('option-1').click();
      await expect(page.getByTestId('feedback')).toBeVisible();
      await noClip(page, 'answered');
      await page.screenshot({ path: `${SHOTS}/type-${sz.name}-2-answered.png` });

      await page.getByTestId('tab-stats').click();
      await expect(page.getByTestId('stat-seen-value')).toBeVisible();
      await noClip(page, 'stats');
      await page.screenshot({ path: `${SHOTS}/type-${sz.name}-3-stats.png` });

      await page.getByTestId('tab-settings').click();
      await noClip(page, 'settings');
      await page.screenshot({ path: `${SHOTS}/type-${sz.name}-4-settings.png` });
      await page.getByTestId('reset-button').click();
      await expect(page.getByTestId('reset-confirm')).toBeVisible();
      await noClip(page, 'confirm');
      await page.screenshot({ path: `${SHOTS}/type-${sz.name}-5-confirm.png` });
      await page.getByTestId('reset-cancel').click();

      await page.getByTestId('install-guide-button').click();
      await expect(page.getByTestId('install-guide')).toBeVisible();
      await noClip(page, 'install');
      await page.screenshot({ path: `${SHOTS}/type-${sz.name}-6-install.png` });
      await page.getByTestId('install-ok').click();

      await page.evaluate(() => indexedDB.databases().then((dbs) => dbs.forEach((d) => d.name && indexedDB.deleteDatabase(d.name))));
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await insets(page);
      for (let i = 0; i < 5; i++) {
        for (let t = 0; t < 3; t++) await page.getByTestId('logo').click();
        await page.locator('.option.hint').click();
        if (i < 4) await page.getByTestId('next').click();
      }
      await expect(page.getByRole('dialog')).toBeVisible();
      await noClip(page, 'joke');
      await page.screenshot({ path: `${SHOTS}/type-${sz.name}-7-joke.png` });
    });
  });
}
