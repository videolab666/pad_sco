import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./e2e",
  testMatch: "ui-workspace.spec.ts",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: "list",
  outputDir: "logs/ui-playwright",
  use: { baseURL: "http://localhost:3100", channel: "chrome", screenshot: "only-on-failure", trace: "retain-on-failure", headless: true },
  webServer: { command: "node node_modules/next/dist/bin/next dev --port 3100", url: "http://localhost:3100", reuseExistingServer: !process.env.CI, timeout: 120_000 },
})
