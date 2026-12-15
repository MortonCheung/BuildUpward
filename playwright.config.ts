import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:5186'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    channel: 'chromium',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --strictPort',
    url: baseURL,
    reuseExistingServer: true,
  },
})
