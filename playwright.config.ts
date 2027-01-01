/**
 * Playwright configuration for EduTech multi-role security & functional E2E tests.
 * Run after installing @playwright/test:
 *   npm install -D @playwright/test && npx playwright install chromium
 *   npx playwright test
 */
const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';

export default {
  testDir: './tests/e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-chrome', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'mobile-android', use: { viewport: { width: 390, height: 844 } } },
  ],
};
