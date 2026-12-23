import { defineConfig } from '@playwright/test';

// Both sites stand on a path of their own, as a site on GitHub Pages does.
const OWN = 'http://127.0.0.1:4180/own/';
const TEST = 'http://127.0.0.1:4181/some/path/';

const desktop = { viewport: { width: 1280, height: 800 } };
const phone = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
};

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  reporter: 'line',
  use: { baseURL: TEST },
  projects: [
    { name: 'desktop', use: { ...desktop, browserName: 'chromium' } },
    { name: 'phone', use: { ...phone, browserName: 'chromium' } },
    { name: 'desktop-safari', use: { ...desktop, browserName: 'webkit' } },
    { name: 'phone-safari', use: { ...phone, browserName: 'webkit' } },
  ],
  metadata: { own: OWN },
  webServer: {
    command: 'node tests/site/serve.js',
    url: TEST,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 1000 },
  },
});
