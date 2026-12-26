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
      "**/.expo/**",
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
        ],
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
        ],
        ["node:*", "bun", "bun:*"],
      ]),
    },
  },
  {
    files: ["packages/data/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        [
          ["@newfront/api", "@newfront/auth", "@newfront/db", "@newfront/env"],
          ["@newfront/server/*", "!@newfront/server/orpc"],
          ["@newfront/ui/components/*", "!@newfront/ui/components/icons"],
          // Both apps run this, so it can't draw or route.
          [
            "react-dom",
            "react-dom/**",
            "react-native",
            "@tanstack/react-router",
          ],
          ["**/apps/**", "**/packages/*/src/**", "node:*", "bun", "bun:*"],
        ],
        [
          {
            name: "@newfront/server/orpc",
            allowTypeImports: true,
            message: "Import only the router client type.",
          },
        ],
      ),
    },
  },
  {
    files: ["apps/mobile/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        [
          [
            "@newfront/auth",
            "@newfront/auth/**",
            "@newfront/db",
            "@newfront/db/**",
          ],
          ["@newfront/server/*", "!@newfront/server/orpc"],
          // Its other components need a browser.
          ["@newfront/ui/components/*", "!@newfront/ui/components/icons"],
          ["@newfront/env/**", "**/apps/**", "**/packages/*/src/**"],
        ],
        [
          {
            name: "@newfront/server",
            message: "Use the router client type export.",
          },
          {
            name: "@newfront/server/orpc",
            allowTypeImports: true,
            message: "The app can import only the router client type.",
          },
        ],
      ),
    },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        [
          [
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
);
