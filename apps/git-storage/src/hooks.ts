import { lstat, mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { DEFAULT_BRANCH } from "@newfront/domain";

// This is application code, stored outside every bare repository. No checked-in
// hook, template or client-supplied command can become an executable hook.
const preReceive = `#!/bin/sh
set -eu
zero=0000000000000000000000000000000000000000
count=0
while read -r old new ref; do
  count=$((count + 1))
  case "$AYUMI_GIT_WRITE_SCOPE" in
    initialise)
      if [ "$count" -ne 1 ] || [ "$ref" != "refs/heads/${DEFAULT_BRANCH}" ] || [ "$old" != "$zero" ] || [ "$new" = "$zero" ]; then
        echo "Initial import must create only the empty protected branch" >&2
        exit 1
      fi
      ;;
    branches)
      case "$ref" in
        refs/heads/${DEFAULT_BRANCH}|refs/heads/ayumi|refs/heads/ayumi/*)
          echo "Protected refs require server policy" >&2
          exit 1 ;;
        refs/heads/*) ;;
        *) echo "Only user branches may be pushed" >&2; exit 1 ;;
      esac
      ;;
    *) echo "A scoped write grant is required" >&2; exit 1 ;;
  esac
done
`;

export async function installTrustedHooks(root: string) {
  // A policy upgrade gets a new immutable directory. Existing hook bytes never
  // change while a receive-pack may still be using them.
  const directory = join(
    root,
    `.trusted-hooks-${createHash("sha256").update(preReceive).digest("hex")}`,
  );
  await mkdir(directory, { mode: 0o700 }).catch((error) => {
    if (!(error instanceof Error && "code" in error && error.code === "EEXIST"))
      throw error;
  });
  const stat = await lstat(directory);
  if (
    !stat.isDirectory() ||
    stat.isSymbolicLink() ||
    stat.uid !== process.getuid!() ||
    (stat.mode & 0o077) !== 0
  )
    throw new Error("Unsafe trusted hook directory");
  const path = join(directory, "pre-receive");
  await writeFile(path, preReceive, { flag: "wx", mode: 0o700 }).catch(
    (error) => {
      if (!(
        error instanceof Error &&
        "code" in error &&
        error.code === "EEXIST"
      ))
        throw error;
    },
  );
  const hook = await lstat(path);
  if (
    !hook.isFile() ||
    hook.isSymbolicLink() ||
    hook.uid !== process.getuid!() ||
    (hook.mode & 0o777) !== 0o700 ||
    (await readFile(path, "utf8")) !== preReceive
  )
    throw new Error("Trusted hook does not match application policy");
  return directory;
}
