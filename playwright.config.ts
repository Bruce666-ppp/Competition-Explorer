import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: /.*\.spec\.ts/,
  workers: 1,
  timeout: 35000,
  expect: { timeout: 6000 },
  use: {
    baseURL: "http://127.0.0.1:4187",
    viewport: { width: 1440, height: 960 },
    locale: "zh-CN",
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
  globalSetup: "./tests/serve.ts",
});
