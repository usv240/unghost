import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

// The page is served from dist/ by scripts/serve.mjs (npm run preview), started by webServer.
const PORT = 4173;
const junitFile = fileURLToPath(new URL("../../reports/junit/playwright.xml", import.meta.url));

export default defineConfig({
  testDir: "e2e",
  // The parity test's command line oracle (task 2.6): six demo checks and two picks through uv.
  globalSetup: "./e2e/parity.global-setup.ts",
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: [["list"], ["junit", { outputFile: junitFile }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run preview",
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    env: { PORT: String(PORT) },
    timeout: 30_000,
  },
});
