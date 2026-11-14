import {
  integrateRepositoryInput,
  type IntegrateRepositoryInput,
  type GitIntegrator,
} from "@newfront/git";
import { integrateRepository } from "./integrate";
import { GitRepositoryReader } from "./read";
import {
  GitReadError,
  GIT_HTTP_REQUEST_LIMIT,
  gitHttpOperationSchema,
  gitHttpOptionsSchema,
  type GitHttpRequest,
  type GitHttpStorage,
  initializeRepositoryInput,
  type InitializeRepositoryInput,
  GitStorageError,
} from "@newfront/git";
import { gitHttpBackend } from "./http";
import { installTrustedHooks } from "./hooks";
import { initializeRepository } from "./initialize";
import { acquireWriter } from "./writer";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  mkdir,
  mkdtemp,
  chmod,
  readdir,
  lstat,
  realpath,
  readFile,
  writeFile,
  rename,
  rm,
} from "node:fs/promises";
import { resolve, join } from "node:path";
import {
  DEFAULT_BRANCH,
  GitAccessScopeSchema,
  gitReadQuerySchema,
  type GitReadQuery,
  RepositoryIdSchema,
  StorageNodeIdSchema,
  type RepositoryId,
  type StorageNodeId,
} from "@newfront/domain";
import type { GitStorage, StoredRepository } from "@newfront/git";

const exec = promisify(execFile);
const HTTP_CONCURRENCY_LIMIT = 4;
function isFsError(error: unknown, code: string): boolean {
  return error instanceof Error && "code" in error && error.code === code;
}

/** Owns a private storage root. Only immutable repository IDs become paths.
 * Repository code, templates, global Git configuration and hooks are not run.
 */
export class NativeGitStorage
  implements GitStorage, GitHttpStorage, GitIntegrator
{
  private readonly inFlight = new Map<
    RepositoryId,
    Promise<StoredRepository>
  >();
  private closing = false;
  private readonly httpOperations = new Set<Promise<unknown>>();
  private readonly repositoryWrites = new Map<RepositoryId, Promise<unknown>>();
  private constructor(
    private readonly root: string,
    readonly nodeId: StorageNodeId,
    private readonly writer: Awaited<ReturnType<typeof acquireWriter>>,
    private readonly hooks: string,
  ) {}

  static async open(directory: string, node: StorageNodeId) {
    const nodeId = StorageNodeIdSchema.parse(node);
    if (process.platform !== "linux")
      throw new Error("Git storage requires Linux");
    const root = resolve(directory);
    await mkdir(root, { recursive: true, mode: 0o700 });
    await NativeGitStorage.privateDirectory(root);
    if ((await realpath(root)) !== root)
      throw new Error("Git storage root cannot contain symlinked ancestors");
    const writer = await acquireWriter(join(root, ".writer-lock"));
    try {
      const identity = join(root, ".node-id");
      try {
        await writeFile(identity, `${nodeId}\n`, { flag: "wx", mode: 0o600 });
      } catch (error) {
        if (!isFsError(error, "EEXIST")) throw error;
      }
      const marker = await lstat(identity);
      if (
        !marker.isFile() ||
        marker.isSymbolicLink() ||
        marker.uid !== process.getuid!() ||
        (marker.mode & 0o077) !== 0
      )
        throw new Error("Unsafe storage node marker");
      if ((await readFile(identity, "utf8")).trim() !== nodeId)
        throw new Error("Storage volume belongs to another node");
      // Only unpublished staging directories are disposable after a crash.
      for (const shard of await readdir(root, { withFileTypes: true })) {
        if (!/^[0-9a-f]{2}$/.test(shard.name)) continue;
        const directory = join(root, shard.name);
        await NativeGitStorage.privateDirectory(directory);
        for (const entry of await readdir(directory)) {
          if (entry.startsWith(".initializing-"))
            await rm(join(directory, entry), { recursive: true, force: true });
        }
      }
      const hooks = await installTrustedHooks(root);
      return new NativeGitStorage(root, nodeId, writer, hooks);
    } catch (error) {
      await writer.close();
      throw error;
    }
  }

  private static async privateDirectory(path: string) {
    const stat = await lstat(path);
    if (
      !stat.isDirectory() ||
      stat.isSymbolicLink() ||
      stat.uid !== process.getuid!() ||
      (stat.mode & 0o077) !== 0
    )
      throw new Error(
        "Git storage directories must be private, owned directories",
      );
  }
  private async git(directory: string, args: string[]) {
    return exec("git", ["-c", "core.hooksPath=/dev/null", ...args], {
      cwd: directory,
      timeout: 10_000,
      maxBuffer: 64 * 1024,
      env: this.gitEnvironment(),
    });
  }
  ensureRepository(value: RepositoryId): Promise<StoredRepository> {
    if (this.closing) throw new Error("Storage is closing");
    this.writer.assertHeld();
    const repoId = RepositoryIdSchema.parse(value);
    const pending = this.inFlight.get(repoId);
    if (pending) return pending;
    const result = this.ensure(repoId).finally(() => {
      this.inFlight.delete(repoId);
    });
    this.inFlight.set(repoId, result);
    return result;
  }
  async readRepository(value: RepositoryId, input: GitReadQuery) {
    if (this.closing) throw new Error("Storage is closing");
    this.writer.assertHeld();
    const repoId = RepositoryIdSchema.parse(value);
    const query = gitReadQuerySchema.parse(input);
    const shard = join(this.root, repoId.slice(0, 2)),
      directory = join(shard, `${repoId}.git`);
    try {
      await NativeGitStorage.privateDirectory(shard);
      await NativeGitStorage.privateDirectory(directory);
    } catch (error) {
      if (isFsError(error, "ENOENT")) throw new GitReadError("NOT_FOUND");
      throw error;
    }
    const signal = AbortSignal.timeout(10_000);
    return new GitRepositoryReader(
      async (args, maxBuffer = 4 * 1024 * 1024) => {
        const operation = exec(
          "git",
          ["--no-replace-objects", "-c", "core.hooksPath=/dev/null", ...args],
          {
            cwd: directory,
            encoding: "buffer",
            signal,
            maxBuffer,
            env: this.gitEnvironment(),
          },
        );
        operation.child.stdin?.end();
        return (await operation).stdout;
      },
    ).read(query);
  }
  httpRepository(value: RepositoryId, request: GitHttpRequest) {
    if (this.closing) throw new Error("Storage is closing");
    this.writer.assertHeld();
    const repoId = RepositoryIdSchema.parse(value);
    GitAccessScopeSchema.parse(request.access);
    gitHttpOperationSchema.parse(request.operation);
    if (request.body.byteLength > GIT_HTTP_REQUEST_LIMIT)
      throw new Error("Git HTTP input exceeds limit");
    if (request.operation.startsWith("advertise-") && request.body.byteLength)
      throw new Error("Git advertisements cannot have request bodies");
    if (this.httpOperations.size >= HTTP_CONCURRENCY_LIMIT)
      return Promise.resolve({
        status: 503,
        contentType: "text/plain",
        body: new TextEncoder().encode("Git storage is at capacity"),
      });
    const options = gitHttpOptionsSchema.parse(request);
    const operation = this.http(repoId, { ...request, ...options }).finally(
      () => {
        this.httpOperations.delete(operation);
      },
    );
    this.httpOperations.add(operation);
    return operation;
  }
  private async http(repoId: RepositoryId, request: GitHttpRequest) {
    if (request.operation.endsWith("receive") && request.access === "read")
      return {
        status: 403,
        contentType: "text/plain",
        body: new TextEncoder().encode("A write grant is required"),
      };
    const relative = `${repoId.slice(0, 2)}/${repoId}.git`;
    await NativeGitStorage.privateDirectory(
      join(this.root, repoId.slice(0, 2)),
    );
    await NativeGitStorage.privateDirectory(join(this.root, relative));
    const run = () =>
      gitHttpBackend(
        this.root,
        relative,
        this.hooks,
        request,
        this.gitEnvironment(),
      );
    return request.operation === "receive"
      ? this.writeRepository(repoId, run)
      : run();
  }
  private writeRepository<T>(
    repoId: RepositoryId,
    run: () => Promise<T>,
  ): Promise<T> {
    const prior = this.repositoryWrites.get(repoId) ?? Promise.resolve();
    // A rejected write must not poison later independent operations.
    const result = prior
      .catch(() => undefined)
      .then(run)
      .finally(() => {
        if (this.repositoryWrites.get(repoId) === result)
          this.repositoryWrites.delete(repoId);
      });
    this.repositoryWrites.set(repoId, result);
    return result;
  }
  initializeRepository(value: InitializeRepositoryInput) {
    const input = initializeRepositoryInput.parse(value);
    if (input.nodeId !== this.nodeId)
      throw new GitStorageError("Wrong storage node");
    return this.mutateRepository(input.repoId, (directory, run) =>
      initializeRepository(directory, input, run),
    );
  }
  integrateRepository(value: IntegrateRepositoryInput) {
    const input = integrateRepositoryInput.parse(value);
    if (input.nodeId !== this.nodeId)
      throw new GitStorageError("Wrong storage node");
    return this.mutateRepository(input.repoId, (_directory, run) =>
      integrateRepository(input, run),
    );
  }
  private mutateRepository<T>(
    repoId: RepositoryId,
    mutate: (
      directory: string,
      run: (
        args: string[],
        data?: string,
        environment?: Record<string, string>,
      ) => Promise<string>,
    ) => Promise<T>,
  ) {
    if (this.closing) throw new Error("Storage is closing");
    this.writer.assertHeld();
    if (this.httpOperations.size >= HTTP_CONCURRENCY_LIMIT)
      throw new GitStorageError("Git storage is at capacity");
    const signal = AbortSignal.timeout(30000);
    const result = this.writeRepository(repoId, async () => {
      this.writer.assertHeld();
      const shard = join(this.root, repoId.slice(0, 2)),
        directory = join(shard, `${repoId}.git`);
      await NativeGitStorage.privateDirectory(shard);
      await NativeGitStorage.privateDirectory(directory);
      await this.ensureRepository(repoId);
      return mutate(directory, async (args, data, environment) => {
        const execution = exec(
          "git",
          [
            "--no-replace-objects",
            "-c",
            "core.hooksPath=/dev/null",
            "-c",
            "core.fsync=all",
            "-c",
            "core.fsyncMethod=fsync",
            ...args,
          ],
          {
            cwd: directory,
            signal,
            maxBuffer: 64 * 1024,
            env: { ...this.gitEnvironment(), ...environment },
          },
        );
        execution.child.stdin?.on("error", () =>
          execution.child.kill("SIGKILL"),
        );
        execution.child.stdin?.end(data ?? "");
        return (await execution).stdout;
      });
    }).finally(() => {
      this.httpOperations.delete(result);
    });
    this.httpOperations.add(result);
    return result;
  }
  private gitEnvironment() {
    return {
      PATH: process.env.PATH,
      LANG: "C",
      LC_ALL: "C",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_SYSTEM: "/dev/null",
      GIT_TERMINAL_PROMPT: "0",
      GIT_OPTIONAL_LOCKS: "0",
    };
  }
  async close() {
    if (this.closing) return;
    this.closing = true;
    await Promise.allSettled(this.inFlight.values());
    await Promise.allSettled(this.httpOperations);
    await this.writer.close();
  }
  private async ensure(repoId: RepositoryId): Promise<StoredRepository> {
    const shard = join(this.root, repoId.slice(0, 2));
    await mkdir(shard, { mode: 0o700 }).catch((error) => {
      if (!isFsError(error, "EEXIST")) throw error;
    });
    await NativeGitStorage.privateDirectory(shard);
    const destination = join(shard, `${repoId}.git`);
    let exists = true;
    try {
      await lstat(destination);
    } catch (error) {
      if (!isFsError(error, "ENOENT")) throw error;
      exists = false;
    }
    if (!exists) {
      const staging = await mkdtemp(join(shard, ".initializing-"));
      try {
        // An empty template prevents inherited sample or administrator hooks.
        const template = join(staging, "template");
        await mkdir(template, { mode: 0o700 });
        const repository = join(staging, "repository.git");
        await this.git(staging, [
          "init",
          "--bare",
          "--object-format=sha1",
          `--initial-branch=${DEFAULT_BRANCH}`,
          `--template=${template}`,
          repository,
        ]);
        await this.git(repository, ["config", "core.hooksPath", this.hooks]);
        await this.git(repository, ["config", "receive.fsckObjects", "true"]);
        await chmod(repository, 0o700);
        try {
          await rename(repository, destination);
        } catch (error) {
          if (!isFsError(error, "EEXIST") && !isFsError(error, "ENOTEMPTY"))
            throw error;
        }
      } finally {
        await rm(staging, { recursive: true, force: true });
      }
    }
    await NativeGitStorage.privateDirectory(destination);
    const { stdout } = await this.git(destination, [
      "rev-parse",
      "--is-bare-repository",
    ]);
    if (stdout.trim() !== "true")
      throw new Error("Stored repository is not bare");
    const [head, format] = await Promise.all([
      this.git(destination, ["symbolic-ref", "HEAD"]),
      this.git(destination, ["rev-parse", "--show-object-format"]),
    ]);
    if (
      head.stdout.trim() !== `refs/heads/${DEFAULT_BRANCH}` ||
      format.stdout.trim() !== "sha1"
    )
      throw new Error("Stored repository does not match its creation contract");
    return { repoId, nodeId: this.nodeId, defaultBranch: DEFAULT_BRANCH };
  }
}
