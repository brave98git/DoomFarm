const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testDir: "./test",
  timeout: 45000,
  workers: 1,
  outputDir: ".expo/test-results",
  use: {
    baseURL: "http://localhost:8090",
    channel: process.platform === "win32" ? "msedge" : undefined,
    viewport: { width: 1440, height: 960 },
  },
  webServer: {
    command: "npm run web -- --port 8090 --localhost",
    url: "http://localhost:8090",
    reuseExistingServer: true,
    timeout: 90000,
  },
});
