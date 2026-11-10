import { z } from "zod";
import {
  RepositoryIdSchema,
  StorageNodeIdSchema,
  GitOperationIdSchema,
  CommitIdSchema,
  RepositoryTemplateSchema,
} from "@newfront/domain";

export const initializeRepositoryInput = z
  .object({
    repoId: RepositoryIdSchema,
    nodeId: StorageNodeIdSchema,
    operationId: GitOperationIdSchema,
    template: RepositoryTemplateSchema,
    requestedAt: z.iso.datetime({ precision: 3 }),
  })
  .strict();
export type InitializeRepositoryInput = z.infer<
  typeof initializeRepositoryInput
>;
export const initializationOutcomeSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("applied"), commitId: CommitIdSchema }).strict(),
  z
    .object({
      status: z.literal("conflict"),
      actualHead: CommitIdSchema.nullable(),
    })
    .strict(),
]);
export const initializeRepositoryOutput = initializeRepositoryInput
  .extend({ outcome: initializationOutcomeSchema })
  .strict();
export type InitializeRepositoryOutput = z.infer<
  typeof initializeRepositoryOutput
>;
export interface GitInitializer {
  initializeRepository(
    input: InitializeRepositoryInput,
  ): Promise<InitializeRepositoryOutput>;
}

// A versioned, dependency-free project. Initialisation writes these files as Git
// objects; it never installs dependencies or executes a repository command.
export const BUN_TYPESCRIPT_TEMPLATE = {
  "README.md":
    "# Bun / TypeScript project\n\nRun `bun run check` to check the project.\n",
  "package.json":
    JSON.stringify(
      {
        name: "ayumi-project",
        private: true,
        type: "module",
        scripts: { check: "bun test" },
      },
      null,
      2,
    ) + "\n",
  "src/greet.ts":
    "export function greet(name: string): string {\n  return `Hello, ${name}!`;\n}\n",
  "src/greet.test.ts":
    'import { expect, test } from "bun:test";\nimport { greet } from "./greet";\n\ntest("greets a person", () => {\n  expect(greet("world")).toBe("Hello, world!");\n});\n',
} as const;
