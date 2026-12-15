import { defineConfig, devices } from "@playwright/test";

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { trace: "on-first-retry" },
  projects: [
    {
      name: "web",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: process.env.E2E_WEB_URL ?? "http://localhost:3000",
      },
      testMatch: /web\/.*\.spec\.ts/,
    },
    {
      name: "portal",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: process.env.E2E_PORTAL_URL ?? "http://localhost:3001",
      },
      testMatch: /portal\/.*\.spec\.ts/,
    },
    {
      name: "admin",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: process.env.E2E_ADMIN_URL ?? "http://localhost:3002",
      },
      testMatch: /admin\/.*\.spec\.ts/,
    },
  ],
  // Locally and in the e2e workflow, start all three apps. Preview runs pass E2E_*_URL instead.
  webServer: process.env.E2E_WEB_URL
    ? undefined
    : [
        {
          command: "pnpm --filter @buildx/web dev",
          url: "http://localhost:3000",
          reuseExistingServer: !isCI,
          timeout: 180_000,
        },
        {
          command: "pnpm --filter @buildx/portal dev",
          url: "http://localhost:3001/login",
          reuseExistingServer: !isCI,
          timeout: 180_000,
        },
        {
          command: "pnpm --filter @buildx/admin dev",
          url: "http://localhost:3002/login",
          reuseExistingServer: !isCI,
          timeout: 180_000,
        },
      ],
});
