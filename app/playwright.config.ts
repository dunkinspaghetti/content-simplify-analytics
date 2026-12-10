import { defineConfig } from "@playwright/test";

// PW_CHROMIUM points a local run at an already installed Chromium. CI installs its own.
const executablePath = process.env.PW_CHROMIUM;

// PLAYWRIGHT_BASE_URL runs the suite against a deployed site (the live smoke job): no local server.
const liveUrl = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: "e2e",
  use: {
    baseURL: liveUrl || "http://localhost:4173",
    viewport: { width: 1280, height: 800 },
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  // Serves the built app. Run npm run build first (npm run e2e does both).
  ...(liveUrl
    ? {}
    : {
        webServer: {
          command: "npm run preview",
          url: "http://localhost:4173",
          reuseExistingServer: true,
        },
      }),
});
