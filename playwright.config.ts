import { defineConfig } from "@playwright/test"
import { existsSync } from "node:fs"
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
const baseURL = process.env.BASE_URL || "http://127.0.0.1:3188"
export default defineConfig({
  testDir: "tests/browser",
  timeout: 30000,
  workers: 2,
  use: {
    baseURL,
    channel: existsSync(edge) ? "msedge" : undefined,
    viewport: { width: 1440, height: 970 },
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
    screenshot: "only-on-failure",
  },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "npm run start -- -p 3188 -H 127.0.0.1",
        url: baseURL,
        reuseExistingServer: true,
        timeout: 60000,
      },
})
