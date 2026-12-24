import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // each test draws a whole country without a graphics card, so not too many at once
  workers: 2,
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 640, height: 400 },
    trace: 'retain-on-failure',
    launchOptions: {
      // set this to use a browser that is already installed
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command: 'npx vite build && npx vite preview --port 4173 --strictPort',
    port: 4173,
    reuseExistingServer: !process.env.CI,
  },
});
