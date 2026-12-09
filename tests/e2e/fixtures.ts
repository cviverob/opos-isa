import { test as base, expect } from '@playwright/test';

/** Simulates an installed app (standalone) so the install guide does not cover the screens under test. */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true, configurable: true }));
    await use(page);
  },
});
export { expect };
