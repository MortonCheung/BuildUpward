import { defineConfig, webkit } from '@playwright/test'
import { existsSync } from 'node:fs'
const baseURL = 'http://127.0.0.1:5192'
const cached = process.env.HOME + '/Library/Caches/ms-playwright/webkit-2405/pw_run.sh'
const executablePath =
  process.env.WEBKIT_PATH ?? (!existsSync(webkit.executablePath()) && existsSync(cached) ? cached : undefined)
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', channel: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit', launchOptions: { executablePath } } },
  ],
  use: { baseURL, viewport: { width: 1440, height: 900 }, screenshot: 'only-on-failure' },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --port 5192 --strictPort --bypass-lock',
    url: baseURL,
    reuseExistingServer: false,
  },
})
