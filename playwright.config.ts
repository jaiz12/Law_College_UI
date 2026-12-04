
import { defineConfig, devices } from '@playwright/test';
import config from './public/config.json';

export default defineConfig({
  testDir: './tests',

  fullyParallel: false,
  forbidOnly: config.CI,
  retries: config.CI ? 2 : 0,
  workers: 1,

  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['junit', { outputFile: 'test-results/results.xml' }]
  ],

  timeout: 60000,

  expect: {
    timeout: 10000
  },

  use: {
    baseURL: config.UI_URL,
    browserName: 'chromium',
    headless: true,

    viewport: {
      width: 1920,
      height: 1080
    },

    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',

    actionTimeout: 15000,
    navigationTimeout: 30000
  },

  projects: [
    // Login setup runs first
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/
    },

    // Desktop application tests
    {
      name: 'chromium',
      testMatch: /application\.spec\.ts/,
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'playwright/.auth/admin.json'
      }
    },

    // Mobile application tests
    {
      name: 'mobile-chrome',
      testMatch: /application\.spec\.ts/,
      dependencies: ['setup'],
      use: {
        ...devices['Pixel 7'],
        storageState: 'playwright/.auth/admin.json'
      }
    }
  ],

  webServer: {
    command: 'npm start -- --host 127.0.0.1',
    url: config.UI_URL,
    reuseExistingServer: !config.CI,
    timeout: 120000
  }
});
