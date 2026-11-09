import { z } from "zod";

// Accept immutable object IDs, never Git revision expressions or command options.
export const CommitIdSchema = z
  .string()
  .regex(/^[0-9a-f]{40}$/)
  .brand("CommitId");
export type CommitId = z.infer<typeof CommitIdSchema>;
export const RepositoryPathSchema = z
  .string()
  .max(4096)
  .refine(
    (path) =>
      path === "" ||
      (!path.includes("\0") &&
        path
          .split("/")
          .every((part) => part !== "" && part !== "." && part !== "..")),
    "Use a repository-relative path without empty, dot or parent segments",
  );
export const gitReadQuerySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("summary") }).strict(),
  z
    .object({
      kind: z.literal("tree"),
      commitId: CommitIdSchema,
      path: RepositoryPathSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal("file"),
      commitId: CommitIdSchema,
      path: RepositoryPathSchema.pipe(z.string().min(1)),
    })
    .strict(),
  z
    .object({
      kind: z.literal("history"),
      commitId: CommitIdSchema,
      offset: z.number().int().min(0).max(100_000).default(0),
    })
    .strict(),
  z.object({ kind: z.literal("commit"), commitId: CommitIdSchema }).strict(),
]);
export type GitReadQuery = z.infer<typeof gitReadQuerySchema>;
export const gitEntrySchema = z.object({
  name: z.string(),
  path: RepositoryPathSchema,
  kind: z.enum(["directory", "file", "symlink", "submodule"]),
  objectId: CommitIdSchema,
  size: z.number().int().nonnegative().nullable(),
});
export const gitCommitSummarySchema = z.object({
  id: CommitIdSchema,
  parents: z.array(CommitIdSchema),
  subject: z.string(),
  authorName: z.string(),
  authorEmail: z.string(),
  authoredAt: z.string(),
});
export const gitReadResultSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("summary"),
    branches: z.array(z.object({ name: z.string(), commitId: CommitIdSchema })),
  }),
  z.object({
    kind: z.literal("tree"),
    commitId: CommitIdSchema,
    path: RepositoryPathSchema,
    entries: z.array(gitEntrySchema),
  }),
  z.object({
    kind: z.literal("file"),
    commitId: CommitIdSchema,
    path: RepositoryPathSchema,
    size: z.number().int().nonnegative(),
    symlink: z.boolean(),
    content: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("text"), text: z.string() }),
      z.object({ kind: z.literal("binary"), base64: z.string() }),
      z.object({ kind: z.literal("too-large") }),
    ]),
  }),
  z.object({
    kind: z.literal("history"),
    commitId: CommitIdSchema,
    offset: z.number().int().nonnegative(),
    commits: z.array(gitCommitSummarySchema),
    hasMore: z.boolean(),
  }),
  z.object({
    kind: z.literal("commit"),
    commit: gitCommitSummarySchema.extend({ message: z.string() }),
    patch: z.string().nullable(),
    patchLimited: z.boolean(),
  }),
]);
export type GitReadResult = z.infer<typeof gitReadResultSchema>;
export const GitReadErrorCodeSchema = z.enum([
  "NOT_FOUND",
  "LIMIT_EXCEEDED",
  "UNSUPPORTED_CONTENT",
]);
export type GitReadErrorCode = z.infer<typeof GitReadErrorCodeSchema>;
