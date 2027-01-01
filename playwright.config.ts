import { defineConfig } from '@playwright/test';

const PORT = 4173;
/** Runs against the built interface and a real server, with the school of the demo in a database of its own. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    // CI runs the engines of Firefox and Safari as well.
    browserName: (process.env.BROWSER || 'chromium') as 'chromium' | 'firefox' | 'webkit',
    baseURL: `http://localhost:${PORT}`,
    timezoneId: 'Europe/Istanbul',
    locale: 'en-GB',
    trace: 'retain-on-failure',
    ...(process.env.CHROMIUM && { launchOptions: { executablePath: process.env.CHROMIUM } })
  },
  projects: [
    { name: 'school', testIgnore: /whole-school/ },
    { name: 'whole school', testMatch: /whole-school/, dependencies: ['school'] }
  ],
  webServer: {
    command: 'bun e2e/server.ts',
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      NODE_ENV: 'production',
      SECURE_COOKIES: 'false',
      PORT: String(PORT),
      TZ: 'Europe/Istanbul',
      DATABASE_URL: process.env.E2E_DATABASE_URL || 'postgres://quiz:quiz@localhost:5432/quiz_e2e',
      UPLOAD_DIR: 'data/e2e'
    }
  }
});
