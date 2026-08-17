import { defineConfig, devices } from '@playwright/test';
import { config } from 'dotenv';

// The specs read the seeded accounts from here. Without this they all skip,
// quietly, which looks like a pass.
config({ path: '.env.local' });

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'admin-desktop',
      testMatch: /admin\..*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1512, height: 945 } },
    },
    {
      // The same person is dispatcher and driver, and checks the day from a
      // phone in the yard. Both surfaces have to hold up at 390px.
      name: 'phone',
      testMatch: /phone\..*\.spec\.ts/,
      use: { ...devices['iPhone 15'], hasTouch: true },
    },
    {
      name: 'field-ipad',
      testMatch: /field\..*\.spec\.ts/,
      use: {
        ...devices['iPad Pro 11'],
        viewport: { width: 1024, height: 1366 },
        hasTouch: true,
      },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'pnpm dev',
        url: 'http://localhost:3000',
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
