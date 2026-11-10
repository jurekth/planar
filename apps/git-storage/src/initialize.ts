import {
  mkdir,
  open,
  readFile,
  readdir,
  rename,
  rm,
  lstat,
} from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { CommitIdSchema, DEFAULT_BRANCH } from "@newfront/domain";
import {
  BUN_TYPESCRIPT_TEMPLATE,
  initializeRepositoryInput,
  initializeRepositoryOutput,
  type InitializeRepositoryInput,
  type InitializeRepositoryOutput,
} from "@newfront/git";

type RunGit = (
  args: string[],
  input?: string,
  environment?: Record<string, string>,
) => Promise<string>;
const intentSchema = initializeRepositoryInput
  .extend({ candidate: CommitIdSchema })
  .strict();

async function syncDirectory(path: string) {
  const directory = await open(path, "r");
  try {
    await directory.sync();
  } finally {
    await directory.close();
  }
}
async function privateDirectory(path: string, parent: string) {
  await mkdir(path, { mode: 0o700 }).catch((error) => {
    if (!(error instanceof Error && "code" in error && error.code === "EEXIST"))
      throw error;
  });
  const stat = await lstat(path);
  if (
    !stat.isDirectory() ||
    stat.isSymbolicLink() ||
    stat.uid !== process.getuid!() ||
    (stat.mode & 0o077) !== 0
  )
    throw new Error("Unsafe Git operation directory");
  await syncDirectory(parent);
}
async function readRecord<T>(
  path: string,
  schema: z.ZodType<T>,
): Promise<T | undefined> {
  try {
    const stat = await lstat(path);
    if (
      !stat.isFile() ||
      stat.isSymbolicLink() ||
      stat.uid !== process.getuid!() ||
      (stat.mode & 0o077) !== 0
    )
      throw new Error("Unsafe Git operation record");
    return schema.parse(JSON.parse(await readFile(path, "utf8")));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      return undefined;
    throw error;
  }
}
async function writeRecord(directory: string, name: string, value: unknown) {
  const temporary = join(directory, `.pending-${crypto.randomUUID()}`);
  const file = await open(temporary, "wx", 0o600);
  try {
    await file.writeFile(JSON.stringify(value) + "\n");
    await file.sync();
  } finally {
    await file.close();
  }
  try {
    await rename(temporary, join(directory, name));
    await syncDirectory(directory);
  } finally {
    await rm(temporary, { force: true });
  }
}
function matches(
  input: InitializeRepositoryInput,
  record: InitializeRepositoryInput,
) {
  if (
    Object.keys(input).some(
      (key) =>
        input[key as keyof typeof input] !== record[key as keyof typeof record],
    )
  )
    throw new Error("Git operation ID was reused for different intent");
}
async function templateCommit(run: RunGit, input: InitializeRepositoryInput) {
  const files: { path: string; oid: string }[] = [];
  for (const [path, text] of Object.entries(BUN_TYPESCRIPT_TEMPLATE)) {
    const blob = CommitIdSchema.parse(
      (await run(["hash-object", "-w", "--stdin"], text)).trim(),
    );
    files.push({ path, oid: blob });
  }
  async function writeTree(
    files: { path: string; oid: string }[],
  ): Promise<string> {
    const entries: string[] = [];
    const directories = new Map<string, { path: string; oid: string }[]>();
    for (const file of files) {
      const slash = file.path.indexOf("/");
      if (slash < 0) entries.push(`100644 blob ${file.oid}\t${file.path}\n`);
      else {
        const name = file.path.slice(0, slash);
        const children = directories.get(name) ?? [];
        children.push({ path: file.path.slice(slash + 1), oid: file.oid });
        directories.set(name, children);
      }
    }
    for (const [name, children] of directories)
      entries.push(`040000 tree ${await writeTree(children)}\t${name}\n`);
    return CommitIdSchema.parse(
      (await run(["mktree"], entries.sort().join(""))).trim(),
    );
  }
  const tree = await writeTree(files);
  const date = `${Math.floor(new Date(input.requestedAt).getTime() / 1000)} +0000`;
  return CommitIdSchema.parse(
    (
      await run(
        ["commit-tree", tree],
        `Initialise ${input.template}\n\nOperation: ${input.operationId}\n`,
        {
          GIT_AUTHOR_NAME: "Ayumi",
          GIT_AUTHOR_EMAIL: "git@ayumi.local",
          GIT_COMMITTER_NAME: "Ayumi",
          GIT_COMMITTER_EMAIL: "git@ayumi.local",
          GIT_AUTHOR_DATE: date,
          GIT_COMMITTER_DATE: date,
        },
      )
    ).trim(),
  );
}

/** Must run under the repository writer gate. Intent is durable before the CAS;
 * an operation-specific candidate proves recovery in the post-CAS crash window.
 * A completed receipt remains authoritative after subsequent branch advances.
 */
export async function initializeRepository(
  directory: string,
  input: InitializeRepositoryInput,
  run: RunGit,
): Promise<InitializeRepositoryOutput> {
  const operations = join(directory, ".ayumi-operations");
  await privateDirectory(operations, directory);
  const operation = join(operations, input.operationId);
  await privateDirectory(operation, operations);
  for (const name of await readdir(operation))
    if (name.startsWith(".pending-")) await rm(join(operation, name));
  const result = await readRecord(
    join(operation, "result.json"),
    initializeRepositoryOutput,
  );
  if (result) {
    matches(input, result);
    if (result.outcome.status === "applied")
      await run(["cat-file", "-e", `${result.outcome.commitId}^{commit}`]);
    return result;
  }
  let intent = await readRecord(join(operation, "intent.json"), intentSchema);
  if (intent) matches(input, intent);
  else {
    intent = { ...input, candidate: await templateCommit(run, input) };
    await writeRecord(operation, "intent.json", intent);
  }
  const refs = (
    await run(["for-each-ref", "--format=%(refname)%00%(objectname)"])
  )
    .trim()
    .split("\n")
    .filter(Boolean);
  const head = refs
    .find((ref) => ref.startsWith(`refs/heads/${DEFAULT_BRANCH}\0`))
    ?.split("\0")[1];
  let outcome: InitializeRepositoryOutput["outcome"];
  if (head === intent.candidate)
    outcome = { status: "applied", commitId: intent.candidate };
  else if (refs.length)
    outcome = {
      status: "conflict",
      actualHead: head ? CommitIdSchema.parse(head) : null,
    };
  else {
    // Native Git enforces the expected missing head; all exposed writers share
    // this gate, and no arbitrary repository hook executes in this operation.
    await run([
      "update-ref",
      `refs/heads/${DEFAULT_BRANCH}`,
      intent.candidate,
      "0".repeat(40),
    ]);
    outcome = { status: "applied", commitId: intent.candidate };
  }
  const receipt = { ...input, outcome };
  await writeRecord(operation, "result.json", receipt);
  return receipt;
}
