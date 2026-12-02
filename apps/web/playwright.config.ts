import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

// The page is served from dist/ by scripts/serve.mjs, started by webServer on its own port. Task 9.3:
// 4173 is also Vite's default preview port, so another project's server on this machine could
// answer there and break a run part way; the tests use 4791, and never reuse a server they did not
// start, so a foreign server makes the run fail at once with "port in use" instead.
const PORT = 4791;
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
    reuseExistingServer: false,
    env: { PORT: String(PORT) },
    timeout: 30_000,
  },
});
