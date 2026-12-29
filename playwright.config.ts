import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:4358';
const baseURL = process.env.SITE || origin + '/business-finder/';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: process.env.CI ? 2 : 3,
  forbidOnly: !!process.env.CI,
  outputDir: 'test-results',
  reporter: 'list',
  timeout: 45000,
  use: {
    baseURL,
    locale: 'ko-KR',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', viewport: { width: 1440, height: 960 } } },
    { name: 'firefox', use: { browserName: 'firefox', viewport: { width: 1024, height: 768 } } },
    {
      name: 'webkit',
      use: {
        browserName: 'webkit',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      },
    },
  ],
  webServer: process.env.SITE
    ? undefined
    : {
        command: 'pnpm exec astro preview --host 127.0.0.1 --port 4358 --ignore-lock',
        url: baseURL,
        timeout: 45000,
      },
});
