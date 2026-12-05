import { defineConfig } from "@playwright/test";

const baseURL = process.env.CGE_QA_BASE_URL;
if (!baseURL || !URL.canParse(baseURL) || new URL(baseURL).protocol !== "https:") {
  throw new Error("Set CGE_QA_BASE_URL to the HTTPS deployment under test.");
}

export default defineConfig({
  testDir: "./tests/live",
  outputDir: "./test-results/live",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: "list",
  use: { baseURL, channel: "chrome" },
});
