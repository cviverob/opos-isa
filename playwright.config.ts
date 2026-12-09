import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 120000 },
  use: { baseURL: 'http://localhost:4173', ...devices['iPhone 13'], browserName: 'chromium', viewport: { width: 390, height: 844 } },
});
