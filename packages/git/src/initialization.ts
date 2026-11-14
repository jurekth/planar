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
    "# Bun / TypeScript app\n\nRun `bun run dev` for development, `bun run start` to serve the app, and `bun run check` to verify it.\n",
  "package.json":
    JSON.stringify(
      {
        name: "ayumi-app",
        private: true,
        type: "module",
        scripts: {
          dev: "bun --hot src/server.ts",
          start: "bun src/server.ts",
          check: "bun test",
        },
      },
      null,
      2,
    ) + "\n",
  "src/app.ts":
    'const page = await Bun.file(new URL("./index.html", import.meta.url)).text();\n\nexport function handleRequest(request: Request): Response {\n  const path = new URL(request.url).pathname;\n  if (path === "/api/health") return Response.json({ status: "ok" });\n  if (path === "/") return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8" } });\n  return new Response("Not found", { status: 404 });\n}\n',
  "src/server.ts":
    'import { handleRequest } from "./app";\n\nconst server = Bun.serve({ port: Number(process.env.PORT ?? 3000), fetch: handleRequest });\nconsole.log(`App listening on ${server.url}`);\n',
  "src/app.test.ts":
    'import { expect, test } from "bun:test";\nimport { handleRequest } from "./app";\n\ntest("serves the app and health endpoint", async () => {\n  expect(handleRequest(new Request("http://localhost/")).headers.get("Content-Type")).toContain("text/html");\n  expect(await handleRequest(new Request("http://localhost/api/health")).json()).toEqual({ status: "ok" });\n  expect(handleRequest(new Request("http://localhost/missing")).status).toBe(404);\n});\n',
  "src/index.html":
    '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Your app</title><style>body{margin:0;background:#f7f7f5;color:#242424;font:16px/1.7 system-ui,sans-serif}main{max-width:680px;margin:16vh auto;padding:32px}small{color:#687168;letter-spacing:.12em}h1{font-size:48px;line-height:1.15;letter-spacing:-.04em}p{color:#656565}</style></head><body><main><small>CREATED WITH AYUMI</small><h1>Your app starts here.</h1><p>This is the starting template. Your first task will turn it into the application described in your brief.</p></main></body></html>\n',
} as const;
