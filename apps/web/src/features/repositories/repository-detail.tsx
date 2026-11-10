import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RepositoryIdSchema, type GitReadQuery } from "@newfront/domain";
import { client } from "@/utils/orpc";
import { useProductWorkspace } from "@/features/workspace";
import { sessionQueryKey } from "@/lib/session-cache";
import { PageLoading, PageState, QueryFailure } from "@/components/page-state";
import { ViewHeader } from "@/components/view-layout";

export function RepositoryDetail(props: {
  repoId: string;
  path: string;
  file: boolean;
}) {
  const parsed = RepositoryIdSchema.safeParse(props.repoId);
  if (!parsed.success)
    return <PageState kind="empty" title="Repository not found" />;
  return <Browser key={parsed.data} {...props} repoId={parsed.data} />;
}
function Browser({
  repoId,
  path,
  file,
}: {
  repoId: ReturnType<typeof RepositoryIdSchema.parse>;
  path: string;
  file: boolean;
}) {
  const { identity, workspace } = useProductWorkspace();
  const cache = useQueryClient();
  const prefix = [
    "account",
    identity.id,
    workspace.organisation.id,
    "repository",
    repoId,
  ];
  const repository = useQuery({
    queryKey: [...prefix, "metadata"],
    queryFn: () => client.repositories.get({ repoId }),
    retry: false,
  });
  function useRead(query: GitReadQuery, enabled: boolean) {
    return useQuery({
      queryKey: [...prefix, "read", query],
      enabled,
      retry: false,
      queryFn: async ({ signal }) => {
        const response = await client.repositories.read(
          { repoId, query },
          { signal },
        );
        if (response.identityId !== identity.id) {
          await cache.invalidateQueries({ queryKey: sessionQueryKey });
          throw new Error("Your account changed. Please try again.");
        }
        return response.result;
      },
    });
  }
  const summary = useRead(
    { kind: "summary" },
    repository.data?.status === "ready",
  );
  const branches =
    summary.data?.kind === "summary" ? summary.data.branches : [];
  const head =
    branches.find((branch) => branch.name === repository.data?.defaultBranch) ??
    branches[0];
  // Content is always read at the immutable commit returned by the branch summary.
  const content = useRead(
    head
      ? { kind: file ? "file" : "tree", commitId: head.commitId, path }
      : { kind: "summary" },
    !!head,
  );
  const error = repository.error ?? summary.error ?? content.error;
  if (error)
    return (
      <QueryFailure
        error={error}
        onRetry={() => void cache.invalidateQueries({ queryKey: prefix })}
      />
    );
  if (!repository.data) return <PageLoading label="Loading repository" />;
  const result = content.data;
  return (
    <section>
      <ViewHeader
        title={repository.data.name}
        subtitle={repository.data.description || "Private team repository"}
      />
      <div className="space-y-4 p-6">
        <Link to="/repositories" className="text-sm hover:underline">
          All repositories
        </Link>
        {repository.data.status !== "ready" ? (
          <PageState
            kind="empty"
            title="Repository setup pending"
            description="Retry setup from the repository list."
          />
        ) : summary.isPending ? (
          <PageLoading label="Loading branches" />
        ) : !head ? (
          <PageState
            kind="empty"
            title="Empty repository"
            description="Initialise a Bun project from the repository list to start browsing."
          />
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              {head.name} · <span className="font-mono">{head.commitId}</span>
            </p>
            <Link
              to="/repository/$repoId"
              params={{ repoId }}
              search={{ path: "", file: false }}
              className="text-sm hover:underline"
            >
              Repository root
            </Link>
            {path && <p className="font-mono text-sm break-all">{path}</p>}
            {content.isPending ? (
              <PageLoading label="Loading content" />
            ) : result?.kind === "tree" ? (
              <ul
                className="divide-y rounded-lg border"
                aria-label="Repository files"
              >
                {path && (
                  <li className="px-4 py-3">
                    <Link
                      to="/repository/$repoId"
                      params={{ repoId }}
                      search={{
                        path: path.split("/").slice(0, -1).join("/"),
                        file: false,
                      }}
                    >
                      Parent directory
                    </Link>
                  </li>
                )}
                {[...result.entries]
                  .sort(
                    (a, b) =>
                      Number(b.kind === "directory") -
                        Number(a.kind === "directory") ||
                      a.name.localeCompare(b.name),
                  )
                  .map((entry) => (
                    <li key={entry.path} className="px-4 py-3 text-sm">
                      {entry.kind === "submodule" ? (
                        <span>{entry.name} (submodule)</span>
                      ) : (
                        <Link
                          to="/repository/$repoId"
                          params={{ repoId }}
                          search={{
                            path: entry.path,
                            file: entry.kind !== "directory",
                          }}
                          className="hover:underline"
                        >
                          {entry.name}
                          {entry.kind === "directory" ? "/" : ""}
                        </Link>
                      )}
                    </li>
                  ))}
              </ul>
            ) : result?.kind === "file" ? (
              result.content.kind === "text" ? (
                <pre className="overflow-auto rounded-lg border p-4 text-xs font-mono whitespace-pre">
                  {result.content.text}
                </pre>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {result.content.kind === "binary"
                    ? "Binary file"
                    : "This file is too large to preview."}
                </p>
              )
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
