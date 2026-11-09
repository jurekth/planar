import { defineConfig } from "@playwright/test";
const database = process.env.AYUMI_E2E_DATABASE_URL;
if (!database)
  throw new Error(
    "Run browser tests through the root bun run test:e2e command",
  );

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.pw.ts",
  workers: 1,
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:5174",
    trace: "retain-on-failure",
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    },
  },
  webServer: [
    {
      command: "bun run --cwd ../server start",
      url: "http://localhost:3100/health",
      reuseExistingServer: false,
      env: {
        DATABASE_URL: database,
        GIT_STORAGE_URL: process.env.GIT_STORAGE_URL!,
        GIT_STORAGE_NODE_ID: process.env.GIT_STORAGE_NODE_ID!,
        GIT_STORAGE_TOKEN: process.env.GIT_STORAGE_TOKEN!,
        PORT: "3100",
        SERVER_HOST: "127.0.0.1",
        NODE_ENV: "test",
        BETTER_AUTH_URL: "http://localhost:3100",
        BETTER_AUTH_SECRET: "browser-tests-only-secret-32-characters-long",
        CORS_ORIGIN: "http://localhost:5174",
      },
    },
    {
      command: "bun run dev --port 5174",
      url: "http://localhost:5174",
      reuseExistingServer: false,
      env: { VITE_SERVER_URL: "http://localhost:3100" },
    },
  ],
});
