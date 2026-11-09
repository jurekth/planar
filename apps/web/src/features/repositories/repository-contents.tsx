import { File, Folder, Link2 } from "lucide-react";
import type { RepositoryEntry, RepositoryLinks } from "./types";

export function RepositoryContents({
  entries,
  path,
  links,
}: {
  entries: RepositoryEntry[];
  path: string;
  links: RepositoryLinks;
}) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">
          Files in {path || "repository root"}
        </caption>
        <thead className="sr-only">
          <tr>
            <th>Name</th>
            <th>Size</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {path && (
            <tr>
              <td colSpan={2} className="px-4 py-2.5">
                <a
                  href={links.file(path.split("/").slice(0, -1).join("/"))}
                  aria-label="Parent directory"
                >
                  ..
                </a>
              </td>
            </tr>
          )}
          {[...entries]
            .sort(
              (a, b) =>
                Number(b.kind === "directory") -
                  Number(a.kind === "directory") ||
                a.name.localeCompare(b.name),
            )
            .map((entry) => {
              const Icon =
                entry.kind === "directory"
                  ? Folder
                  : entry.kind === "symlink"
                    ? Link2
                    : File;
              return (
                <tr key={entry.path} className="hover:bg-muted/40">
                  <td className="px-4 py-2.5">
                    <a
                      href={links.file(entry.path)}
                      className="inline-flex items-center gap-2 hover:text-primary hover:underline"
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      {entry.name}
                    </a>
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs text-muted-foreground">
                    {entry.kind === "directory" ? "—" : `${entry.size} B`}
                  </td>
                </tr>
              );
            })}
          {!entries.length && (
            <tr>
              <td colSpan={2} className="px-4 py-6 text-muted-foreground">
                This directory is empty.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
