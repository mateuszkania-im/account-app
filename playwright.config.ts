import { defineConfig, devices } from '@playwright/test'

const chromiumOnly = /back-forward-cache\.spec/

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env['CI']),
  use: {
    baseURL: 'http://localhost:4173',
    locale: 'en-GB',
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', testIgnore: chromiumOnly, use: devices['Desktop Firefox'] },
    { name: 'webkit', testIgnore: chromiumOnly, use: devices['Desktop Safari'] },
  ],
  webServer: [
    { command: 'node e2e/strapi.ts', url: 'http://localhost:4175' },
    {
      command: 'npm run build && npm run preview -- --port 4173 --strictPort',
      url: 'http://localhost:4173',
      env: { GRAPHQL_ENDPOINT: 'http://localhost:4175/graphql' },
    },
  ],
})
