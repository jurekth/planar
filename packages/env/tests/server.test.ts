import { expect, test } from "bun:test";
import { readServerEnv } from "../src/server";
const config = {
  GIT_STORAGE_URL: "http://localhost:3002",
  GIT_STORAGE_NODE_ID: "3a1ce42c-7231-4d0e-bcf2-7154f3a82ef4",
  GIT_STORAGE_TOKEN: "environment-test-token-at-least-32-characters",
  DATABASE_URL: "postgresql://localhost/ayumi",
  BETTER_AUTH_SECRET: "a-secret-that-is-at-least-32-characters",
  BETTER_AUTH_URL: "http://localhost:3000",
  CORS_ORIGIN: "http://localhost:5173",
};

test("production requires HTTPS and a sufficiently long secret", () => {
  expect(() => readServerEnv({ ...config, NODE_ENV: "production" })).toThrow(
    "HTTPS",
  );
  expect(
    readServerEnv({
      ...config,
      NODE_ENV: "production",
      BETTER_AUTH_URL: "https://api.ayumi.example",
      CORS_ORIGIN: "https://ayumi.example",
    }).PORT,
  ).toBe(3000);
  expect(() =>
    readServerEnv({ ...config, BETTER_AUTH_SECRET: "short" }),
  ).toThrow();
});
test("origin configuration rejects empty entries, credentials and paths", () => {
  for (const value of [
    "http://localhost:5173,",
    "http://user:password@localhost",
    "http://localhost:5173/path",
    "https://ayumi.example/",
  ]) {
    expect(() => readServerEnv({ ...config, CORS_ORIGIN: value })).toThrow();
  }
  expect(
    readServerEnv({
      ...config,
      CORS_ORIGIN: "http://localhost:5173, https://ayumi.example",
    }).CORS_ORIGIN,
  ).toEqual(["http://localhost:5173", "https://ayumi.example"]);
});
