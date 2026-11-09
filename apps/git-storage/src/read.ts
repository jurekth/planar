import {
  CommitIdSchema,
  type CommitId,
  type GitReadQuery,
  type GitReadResult,
} from "@newfront/domain";
import { GitReadError } from "@newfront/git";

export const FILE_LIMIT = 512 * 1024;
const PATCH_LIMIT = 256 * 1024;
const ENTRY_LIMIT = 1000;
const PAGE_SIZE = 25;
type RunGit = (args: string[], maxBuffer?: number) => Promise<Buffer>;
function decode(bytes: Uint8Array) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new GitReadError("UNSUPPORTED_CONTENT");
  }
}
function fields(buffer: Buffer) {
  const text = decode(buffer);
  return text === "" ? [] : text.replace(/\n$/, "").split("\n");
}
function isExit(error: unknown, code: number) {
  return error instanceof Error && "code" in error && error.code === code;
}
export function isOutputLimit(error: unknown) {
  return (
    error instanceof Error &&
    "code" in error &&
    error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER"
  );
}

/** Reads only reachable commit snapshots. No worktree, hooks, diff drivers,
 * symlink targets or repository code are executed while rendering content.
 */
export class GitRepositoryReader {
  constructor(private readonly run: RunGit) {}
  async read(query: GitReadQuery): Promise<GitReadResult> {
    try {
      return await this.readBounded(query);
    } catch (error) {
      if (isOutputLimit(error)) throw new GitReadError("LIMIT_EXCEEDED");
      throw error;
    }
  }
  private async readBounded(query: GitReadQuery): Promise<GitReadResult> {
    if (query.kind === "summary") {
      const lines = fields(
        await this.run([
          "for-each-ref",
          `--count=${ENTRY_LIMIT + 1}`,
          "--format=%(refname)%00%(objectname)",
          "refs/heads/",
        ]),
      );
      if (lines.length > ENTRY_LIMIT) throw new GitReadError("LIMIT_EXCEEDED");
      const branches = lines.map((line) => {
        const [ref, id] = line.split("\0");
        if (!ref?.startsWith("refs/heads/"))
          throw new Error("Invalid stored branch");
        return {
          name: ref.slice("refs/heads/".length),
          commitId: CommitIdSchema.parse(id),
        };
      });
      return { kind: "summary", branches };
    }
    await this.reachable(query.commitId);
    if (query.kind === "tree") {
      const tree = query.path
        ? await this.objectAt(query.commitId, query.path)
        : `${query.commitId}^{tree}`;
      if (decode(await this.run(["cat-file", "-t", tree])).trim() !== "tree")
        throw new GitReadError("NOT_FOUND");
      const entries = this.entries(
        await this.run(["ls-tree", "-z", "-l", tree]),
        query.path,
      );
      return {
        kind: "tree",
        commitId: query.commitId,
        path: query.path,
        entries,
      };
    }
    if (query.kind === "file") {
      const rows = this.entries(
        await this.run([
          "--literal-pathspecs",
          "ls-tree",
          "-z",
          "-l",
          query.commitId,
          "--",
          query.path,
        ]),
        "",
      );
      const entry = rows.find((entry) => entry.path === query.path);
      if (
        !entry ||
        (entry.kind !== "file" && entry.kind !== "symlink") ||
        entry.size === null
      )
        throw new GitReadError("NOT_FOUND");
      const base = {
        kind: "file" as const,
        commitId: query.commitId,
        path: query.path,
        size: entry.size,
        symlink: entry.kind === "symlink",
      };
      if (entry.size > FILE_LIMIT)
        return { ...base, content: { kind: "too-large" } };
      const data = await this.run(
        ["cat-file", "blob", entry.objectId],
        FILE_LIMIT + 1,
      );
      if (data.length !== entry.size)
        throw new Error("Stored blob size changed");
      let text: string | undefined;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(data);
      } catch {
        /* Non-UTF-8 files remain downloadable bytes. */
      }
      const binary =
        text === undefined || /[\u0000-\u0008\u000E-\u001F]/.test(text);
      return {
        ...base,
        content: binary
          ? { kind: "binary", base64: data.toString("base64") }
          : { kind: "text", text: text! },
      };
    }
    if (query.kind === "history") {
      const ids = fields(
        await this.run([
          "rev-list",
          `--max-count=${PAGE_SIZE + 1}`,
          `--skip=${query.offset}`,
          query.commitId,
          "--",
        ]),
      ).map((id) => CommitIdSchema.parse(id));
      const commits: Awaited<ReturnType<GitRepositoryReader["commit"]>>[] = [];
      for (
        let offset = 0;
        offset < Math.min(ids.length, PAGE_SIZE);
        offset += 4
      ) {
        commits.push(
          ...(await Promise.all(
            ids
              .slice(offset, Math.min(offset + 4, PAGE_SIZE))
              .map((id) => this.commit(id)),
          )),
        );
      }
      return {
        kind: "history",
        commitId: query.commitId,
        offset: query.offset,
        commits: commits.map(({ message: _message, ...summary }) => summary),
        hasMore: ids.length > PAGE_SIZE,
      };
    }
    const commit = await this.commit(query.commitId);
    const options = [
      "--no-ext-diff",
      "--no-textconv",
      "--no-renames",
      "--no-color",
      "--src-prefix=a/",
      "--dst-prefix=b/",
    ];
    let patch: string | null = null,
      patchLimited = false;
    try {
      const args = commit.parents[0]
        ? ["diff", ...options, commit.parents[0], query.commitId, "--"]
        : [
            "diff-tree",
            ...options,
            "--root",
            "-p",
            "--no-commit-id",
            query.commitId,
            "--",
          ];
      patch = decode(await this.run(args, PATCH_LIMIT));
    } catch (error) {
      if (isOutputLimit(error)) patchLimited = true;
      else if (
        error instanceof GitReadError &&
        error.code === "UNSUPPORTED_CONTENT"
      )
        patchLimited = true;
      else throw error;
    }
    return { kind: "commit", commit, patch, patchLimited };
  }
  private async reachable(id: CommitId) {
    try {
      await this.run([
        "rev-parse",
        "--verify",
        "--end-of-options",
        `${id}^{commit}`,
      ]);
    } catch (error) {
      if (isExit(error, 128)) throw new GitReadError("NOT_FOUND");
      throw error;
    }
    const refs = await this.run([
      "for-each-ref",
      "--count=1",
      `--contains=${id}`,
      "--format=%(refname)",
      "refs/heads/",
      "refs/tags/",
    ]);
    if (!refs.length) throw new GitReadError("NOT_FOUND");
  }
  private async objectAt(id: CommitId, path: string) {
    try {
      return CommitIdSchema.parse(
        decode(
          await this.run([
            "rev-parse",
            "--verify",
            "--end-of-options",
            `${id}:${path}`,
          ]),
        ).trim(),
      );
    } catch (error) {
      if (isExit(error, 128)) throw new GitReadError("NOT_FOUND");
      throw error;
    }
  }
  private entries(bytes: Buffer, path: string) {
    const records = decode(bytes).split("\0");
    if (records.pop() !== "") throw new Error("Invalid tree response");
    if (records.length > ENTRY_LIMIT) throw new GitReadError("LIMIT_EXCEEDED");
    return records.map((record) => {
      const match =
        /^([0-7]{6}) (blob|tree|commit) ([a-f0-9]{40}) +(-|[0-9]+)\t([\s\S]+)$/.exec(
          record,
        );
      if (!match) throw new Error("Invalid stored tree entry");
      const [, mode, type, oid, size, name] = match;
      const fullPath = path ? `${path}/${name}` : name!;
      return {
        name: name!.split("/").at(-1)!,
        path: fullPath,
        objectId: CommitIdSchema.parse(oid),
        kind:
          type === "tree"
            ? ("directory" as const)
            : type === "commit"
              ? ("submodule" as const)
              : mode === "120000"
                ? ("symlink" as const)
                : ("file" as const),
        size: size === "-" ? null : Number(size),
      };
    });
  }
  private async commit(id: CommitId) {
    const raw = decode(await this.run(["cat-file", "commit", id], PATCH_LIMIT));
    const separator = raw.indexOf("\n\n");
    if (separator < 0) throw new Error("Invalid stored commit");
    const headers = raw.slice(0, separator).split("\n"),
      message = raw.slice(separator + 2);
    const author = /^author (.*) <([^<>]*)> (-?\d+) [+-]\d{4}$/.exec(
      headers.find((header) => header.startsWith("author ")) ?? "",
    );
    if (!author || author[1]!.length > 4096 || author[2]!.length > 4096)
      throw new GitReadError("UNSUPPORTED_CONTENT");
    const date = new Date(Number(author[3]) * 1000);
    if (!Number.isFinite(date.getTime()))
      throw new GitReadError("UNSUPPORTED_CONTENT");
    return {
      id,
      parents: headers
        .filter((line) => line.startsWith("parent "))
        .map((line) => CommitIdSchema.parse(line.slice(7))),
      subject: (message.split("\n", 1)[0] ?? "").slice(0, 512),
      message,
      authorName: author[1]!,
      authorEmail: author[2]!,
      authoredAt: date.toISOString(),
    };
  }
}
