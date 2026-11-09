import { describe, expect, test } from "bun:test";
import { ESLint } from "eslint";

const eslint = new ESLint({ cwd: new URL("../../", import.meta.url).pathname });

async function errors(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath });
  if (!result) throw new Error("ESLint returned no result");
  return result.messages.filter((message) => message.severity === 2);
}

describe("workspace import boundaries", () => {
  test("shared UI cannot reach product or server code", async () => {
    for (const source of [
      "@/mocks/workspace",
      "@newfront/db",
      "@newfront/auth",
      "../../../apps/web/src/main",
      "node:fs",
    ]) {
      expect(
        await errors(
          `import value from '${source}';`,
          "packages/ui/src/violation.tsx",
        ),
      ).toHaveLength(1);
    }
  });

  test("web can consume the router type without bundling the server", async () => {
    expect(
      await errors(
        "import type { AppRouterClient } from '@newfront/server/orpc';",
        "apps/web/src/violation.ts",
      ),
    ).toHaveLength(0);
    expect(
      await errors(
        "import { router } from '@newfront/server/orpc';",
        "apps/web/src/violation.ts",
      ),
    ).toHaveLength(1);
    for (const source of [
      "@newfront/db",
      "@newfront/auth",
      "@newfront/git",
      "@newfront/git-storage",
      "@newfront/env/server",
      "@newfront/server/context",
    ]) {
      expect(
        await errors(
          `import value from '${source}';`,
          "apps/web/src/violation.ts",
        ),
      ).toHaveLength(1);
    }
  });

  test("web consumes UI exports and UI consumes its primitives", async () => {
    expect(
      await errors(
        "import { Button } from '@newfront/ui/components/button';",
        "apps/web/src/valid.ts",
      ),
    ).toHaveLength(0);
    expect(
      await errors(
        "import { Button } from '@base-ui/react/button';",
        "packages/ui/src/valid.tsx",
      ),
    ).toHaveLength(0);
    expect(
      await errors(
        "import { Button } from '../../../packages/ui/src/components/button';",
        "apps/web/src/violation.ts",
      ),
    ).toHaveLength(1);
  });
});

test("contracts and domain remain independent of transport and persistence", async () => {
  for (const filePath of [
    "packages/domain/src/violation.ts",
    "packages/api/src/violation.ts",
  ]) {
    for (const source of [
      "@newfront/db",
      "@newfront/auth",
      "@newfront/server/orpc",
      "hono",
      "drizzle-orm",
      "react",
      "node:child_process",
    ]) {
      expect(
        await errors(`import value from '${source}';`, filePath),
      ).toHaveLength(1);
    }
  }
  expect(
    await errors(
      "import { UserIdSchema } from '@newfront/domain';",
      "packages/api/src/valid.ts",
    ),
  ).toHaveLength(0);
});

test("persistence and authentication depend on lower layers only", async () => {
  expect(
    await errors(
      "import { appContract } from '@newfront/api';",
      "packages/db/src/violation.ts",
    ),
  ).toHaveLength(1);
  expect(
    await errors(
      "import { service } from '@newfront/server';",
      "packages/auth/src/violation.ts",
    ),
  ).toHaveLength(1);
  expect(
    await errors(
      "import { user } from '@newfront/db/schema/auth';",
      "packages/auth/src/valid.ts",
    ),
  ).toHaveLength(0);
});

test("fixture modules cannot import production mutation clients", async () => {
  expect(
    await errors(
      "import { client } from '@/utils/orpc';",
      "apps/web/src/mocks/violation.ts",
    ),
  ).toHaveLength(1);
  expect(
    await errors(
      "import { authClient } from '@/lib/auth-client';",
      "apps/web/src/mocks/violation.ts",
    ),
  ).toHaveLength(1);
});

test("Git storage cannot access product persistence or authentication", async () => {
  for (const filePath of [
    "packages/git/src/violation.ts",
    "apps/git-storage/src/violation.ts",
  ]) {
    for (const source of [
      "@newfront/db",
      "@newfront/auth",
      "@newfront/server/orpc",
    ]) {
      expect(
        await errors(`import value from '${source}';`, filePath),
      ).toHaveLength(1);
    }
  }
});
