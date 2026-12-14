import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  timeout: 120000,
  workers: 1,
  expect: { timeout: 20000 },
  use: {
    baseURL: process.env.STORE_URL || "http://localhost:3000",
    viewport: { width: 1080, height: 720 },
    launchOptions: { executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] },
  },
});
