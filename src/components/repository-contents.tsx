import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { File, Folder, Link2 } from "lucide-react";
import { contentsQuery } from "@/api/repositories";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RepositoryReadme } from "@/components/repository-markdown";
import { RepositoryFilePreview } from "@/components/repository-file-preview";
import { rawFileUrl } from "@/lib/repository-file";
import { QueryFailure } from "@/components/page-state";

export function RepositoryContents({
  owner,
  repo,
  selectedRef,
  path,
}: {
  owner: string;
  repo: string;
  selectedRef: string;
  path: string;
}) {
  const contents = useQuery(contentsQuery(owner, repo, selectedRef, path));
  const search = { ref: selectedRef };
  const parts = path.split("/").filter(Boolean);
  const parent = parts.slice(0, -1).join("/");
  const readme = Array.isArray(contents.data)
    ? contents.data.find(
        (entry) =>
          entry.type === "file" && /^readme\.md$/i.test(entry.name || ""),
      )
    : undefined;

  return (
    <div className="mt-4">
      <nav aria-label="File breadcrumbs" className="mb-4">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm">
          <li>
            <Link
              to="/$owner/$repo"
              params={{ owner, repo }}
              search={search}
              aria-current={!path ? "page" : undefined}
              className="font-medium text-primary hover:underline "
            >
              {repo}
            </Link>
          </li>
          {parts.map((part, index) => (
            <li key={index} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="text-muted-foreground">
                /
              </span>
              {index === parts.length - 1 ? (
                <span aria-current="page" className="break-all font-medium">
                  {part}
                </span>
              ) : (
                <Link
                  to="/$owner/$repo/tree/$"
                  params={{
                    owner,
                    repo,
                    _splat: parts.slice(0, index + 1).join("/"),
                  }}
                  search={search}
                  className="break-all text-primary hover:underline "
                >
                  {part}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
      {contents.isPending ? (
        <Skeleton
          className="h-52 w-full"
          role="status"
          aria-label="Loading repository contents"
        />
      ) : contents.isError ? (
        <QueryFailure
          error={contents.error}
          onRetry={() => void contents.refetch()}
        />
      ) : Array.isArray(contents.data) ? (
        <>
          <div className="overflow-hidden rounded-lg border">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Files in {path || repo} on {selectedRef}
              </caption>
              <thead className="sr-only">
                <tr>
                  <th>Name</th>
                  <th>Size</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {path && (
                  <tr className="hover:bg-muted/40">
                    <td colSpan={2} className="px-4 py-2.5">
                      {parent ? (
                        <Link
                          to="/$owner/$repo/tree/$"
                          params={{ owner, repo, _splat: parent }}
                          search={search}
                          aria-label="Parent directory"
                          className="text-primary hover:underline "
                        >
                          ..
                        </Link>
                      ) : (
                        <Link
                          to="/$owner/$repo"
                          params={{ owner, repo }}
                          search={search}
                          aria-label="Parent directory"
                          className="text-primary hover:underline "
                        >
                          ..
                        </Link>
                      )}
                    </td>
                  </tr>
                )}
                {[...contents.data]
                  .sort(
                    (a, b) =>
                      Number(b.type === "dir") - Number(a.type === "dir") ||
                      (a.name || "").localeCompare(b.name || ""),
                  )
                  .map((entry) => {
                    if (!entry.name || !entry.path) return null;
                    const Icon =
                      entry.type === "dir"
                        ? Folder
                        : entry.type === "symlink"
                          ? Link2
                          : File;
                    return (
                      <tr key={entry.path} className="hover:bg-muted/40">
                        <td className="px-4 py-2.5">
                          <Link
                            to="/$owner/$repo/tree/$"
                            params={{ owner, repo, _splat: entry.path }}
                            search={search}
                            className="inline-flex items-center gap-2 hover:text-primary hover:underline "
                          >
                            <Icon
                              className={`size-4 shrink-0 ${entry.type === "dir" ? "text-primary" : "text-muted-foreground"}`}
                              aria-hidden="true"
                            />
                            <span className="break-all">{entry.name}</span>
                          </Link>
                        </td>
                        <td className="w-24 whitespace-nowrap px-4 py-2.5 text-right text-xs text-muted-foreground">
                          {entry.type === "dir" ? "—" : `${entry.size ?? 0} B`}
                        </td>
                      </tr>
                    );
                  })}
                {contents.data.length === 0 && (
                  <tr>
                    <td colSpan={2} className="px-4 py-6 text-muted-foreground">
                      This directory is empty.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {readme?.path && (
            <RepositoryReadme
              owner={owner}
              repo={repo}
              selectedRef={selectedRef}
              path={readme.path}
            />
          )}
        </>
      ) : (
        <div className="rounded-lg border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-2 font-medium">
              <File className="size-4" aria-hidden="true" />
              {contents.data.name}
            </h2>
            {contents.data.path && (
              <a
                href={rawFileUrl(owner, repo, selectedRef, contents.data.path)}
                className={buttonVariants({ variant: "outline" })}
              >
                View raw
              </a>
            )}
          </div>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Type</dt>
            <dd>{contents.data.type}</dd>
            <dt className="text-muted-foreground">Size</dt>
            <dd>{contents.data.size ?? 0} bytes</dd>
            {contents.data.target && (
              <>
                <dt className="text-muted-foreground">Target</dt>
                <dd className="break-all">{contents.data.target}</dd>
              </>
            )}
            {contents.data.last_commit_sha && (
              <>
                <dt className="text-muted-foreground">Last commit</dt>
                <dd className="font-mono">
                  {contents.data.last_commit_sha.slice(0, 7)}
                </dd>
              </>
            )}
          </dl>
          {contents.data.path && (
            <div className="mt-4 border-t pt-5">
              <RepositoryFilePreview
                file={contents.data}
                owner={owner}
                repo={repo}
                selectedRef={selectedRef}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
