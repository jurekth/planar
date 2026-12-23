import tseslint from "typescript-eslint";

const restrict = (patterns, paths = []) => [
  "error",
  {
    paths,
    patterns: patterns.map((group) => ({
      group,
      message: "Import through the owning package's public boundary.",
    })),
  },
];

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.turbo/**",
      "**/.tanstack/**",
      "**/routeTree.gen.ts",
      "**/schema.d.ts",
    ],
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { parser: tseslint.parser },
    rules: {
      "no-restricted-imports": restrict([
        ["**/apps/**", "**/packages/*/src/**"],
      ]),
    },
  },
  {
    files: ["packages/domain/**/*.ts", "packages/api/**/*.ts"],
    rules: {
      "no-restricted-imports": restrict([
        ["@newfront/*", "!@newfront/domain"],
        [
          "hono",
          "hono/**",
          "drizzle-orm",
          "drizzle-orm/**",
          "pg",
          "better-auth",
          "better-auth/**",
          "@temporalio/*",
          "react",
          "react/**",
          "react-dom",
          "react-dom/**",
          "node:*",
          "bun",
          "bun:*",
        ],
        ["**/apps/**", "**/packages/*/src/**"],
      ]),
    },
  },
  {
    files: ["packages/{domain,api}/tests/**/*.ts"],
    rules: {
      "no-restricted-imports": restrict([
        ["@newfront/*", "!@newfront/domain"],
        ["**/apps/**", "**/packages/*/src/**"],
      ]),
    },
  },
  {
    files: ["packages/domain/src/**/*.ts"],
    rules: {
      "no-restricted-imports": restrict([
        [
          "@newfront/*",
          "hono",
          "hono/**",
          "drizzle-orm",
          "drizzle-orm/**",
          "pg",
          "better-auth",
          "better-auth/**",
          "@temporalio/*",
          "react",
          "react/**",
          "react-dom",
          "react-dom/**",
          "node:*",
          "bun",
          "bun:*",
        ],
        ["**/apps/**", "**/packages/*/src/**"],
      ]),
    },
  },
  {
    // The interpreter core runs inside the Temporal workflow sandbox: no IO,
    // clock, randomness or platform modules.
    files: ["packages/runtime/**/*.ts"],
    rules: {
      "no-restricted-imports": restrict([
        ["@newfront/*", "!@newfront/domain"],
        [
          "hono",
          "hono/**",
          "drizzle-orm",
          "drizzle-orm/**",
          "pg",
          "@temporalio/*",
          "react",
          "react/**",
          "node:*",
          "bun",
        ],
        ["**/apps/**", "**/packages/*/src/**"],
      ]),
      "no-restricted-globals": [
        "error",
        { name: "Date", message: "The core has no clock." },
        { name: "crypto", message: "The core is deterministic." },
        { name: "setTimeout", message: "Timers are Temporal commands." },
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "Math",
          property: "random",
          message: "The core is deterministic.",
        },
      ],
    },
  },
  {
    files: ["packages/runtime/tests/**/*.ts"],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: ["packages/db/**/*.ts"],
    rules: {
      "no-restricted-imports": restrict([
        ["@newfront/*", "!@newfront/domain"],
        [
          "**/apps/**",
          "**/packages/*/src/**",
          "hono",
          "hono/**",
          "react",
          "react/**",
          "better-auth",
          "better-auth/**",
          "@temporalio/*",
        ],
      ]),
    },
  },
  {
    files: ["packages/git/**/*.ts"],
    rules: {
      "no-restricted-imports": restrict([
        ["@newfront/*", "!@newfront/domain"],
        ["**/apps/**", "**/packages/*/src/**", "node:*", "bun", "bun:*"],
      ]),
    },
  },
  {
    files: ["apps/git-storage/**/*.ts"],
    rules: {
      "no-restricted-imports": restrict([
        ["@newfront/*", "!@newfront/domain", "!@newfront/git"],
        ["**/apps/**", "**/packages/*/src/**"],
      ]),
    },
  },
  {
    files: ["packages/auth/**/*.ts"],
    rules: {
      "no-restricted-imports": restrict([
        ["@newfront/*", "!@newfront/db", "!@newfront/db/**"],
        [
          "**/apps/**",
          "**/packages/*/src/**",
          "hono",
          "hono/**",
          "react",
          "react/**",
          "@temporalio/*",
        ],
      ]),
    },
  },
  {
    files: ["packages/env/**/*.ts"],
    rules: {
      "no-restricted-imports": restrict([
        ["@newfront/*", "!@newfront/domain"],
        ["**/apps/**", "**/packages/*/src/**"],
      ]),
    },
  },
  {
    files: ["packages/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict([
        ["@newfront/*", "**/apps/**", "**/packages/*/src/**", "@/**"],
        [
          "hono",
          "hono/**",
          "drizzle-orm",
          "drizzle-orm/**",
          "better-auth",
          "better-auth/**",
          "@temporalio/*",
        ],
        ["node:*", "bun", "bun:*"],
      ]),
    },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        [
          [
            "@newfront/git",
            "@newfront/git/**",
            "@newfront/git-storage",
            "@newfront/git-storage/**",
            "@newfront/auth",
            "@newfront/auth/**",
            "@newfront/db",
            "@newfront/db/**",
            "@newfront/api",
            "@newfront/api/**",
          ],
          ["@newfront/server/*", "!@newfront/server/orpc"],
          ["@newfront/env/server", "**/apps/**", "**/packages/*/src/**"],
        ],
        [
          {
            name: "@newfront/server",
            message: "Use the router client type export.",
          },
          {
            name: "@newfront/server/orpc",
            allowTypeImports: true,
            message: "The web can import only the router client type.",
          },
        ],
      ),
    },
  },
  {
    files: ["apps/web/src/mocks/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict([
        [
          "@newfront/auth",
          "@newfront/auth/**",
          "@newfront/db",
          "@newfront/db/**",
          "@newfront/api",
          "@newfront/api/**",
          "@newfront/server",
          "@newfront/server/**",
          "@newfront/env/server",
        ],
        [
          "@/utils/orpc",
          "@/lib/auth-client",
          "@/features/auth",
          "@/features/auth/**",
          "@/features/workspace",
          "@/features/workspace/**",
        ],
        ["**/apps/**", "**/packages/*/src/**"],
      ]),
      "no-restricted-globals": [
        "error",
        "fetch",
        "XMLHttpRequest",
        "WebSocket",
        "EventSource",
      ],
    },
  },
);
