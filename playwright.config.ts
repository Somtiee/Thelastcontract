import { defineConfig, devices } from '@playwright/test';

// Two servers: the production build (smoke, title, archives) and a capture build with the dev hooks, which the
// movement feel suite (tests/feel) drives on the game clock. Both run under `npm run smoke`.
const chromium = {
  ...devices['Desktop Chrome'],
  launchOptions: { executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] }
};

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: { headless: true },
  webServer: [
    {
      command: 'npm run preview',
      url: 'http://localhost:4173/',
      reuseExistingServer: !process.env.CI,
      stdout: 'ignore',
      stderr: 'ignore',
      timeout: 120_000
    },
    {
      command: 'npm run preview:capture',
      url: 'http://localhost:4174/',
      reuseExistingServer: !process.env.CI,
      stdout: 'ignore',
      stderr: 'ignore',
      timeout: 180_000
    }
  ],
  projects: [
    {
      name: 'chromium',
      testDir: './tests/e2e',
      testMatch: /.*\.spec\.ts/,
      // As before Prompt 04: Desktop Chrome's 1280×720 viewport (the e2e suites set their own sizes where it matters).
      use: { ...chromium, baseURL: 'http://localhost:4173/' }
    },
    {
      name: 'feel',
      testDir: './tests/feel',
      testMatch: /.*\.spec\.ts/,
      use: { ...chromium, baseURL: 'http://localhost:4174/', viewport: { width: 1920, height: 1080 } }
    }
  ]
});
