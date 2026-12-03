import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.FAYPIK_TEST_URL ?? "http://127.0.0.1:3100";
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

export default defineConfig({
  testDir: "./tests",
  workers: 2,
  use: {
    baseURL,
    ...devices["Desktop Chrome"],
    launchOptions: executablePath ? { executablePath } : undefined,
  },
  webServer: process.env.FAYPIK_TEST_URL ? undefined : {
    command: "npm run start -- --hostname 127.0.0.1 --port 3100",
    url: baseURL,
    reuseExistingServer: false,
  },
});
