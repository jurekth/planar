import { useState } from "react";
import {
  BranchIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FileIcon,
  FolderIcon,
} from "@newfront/ui/components/icons";
import { Select } from "@newfront/ui/components/select";
import { SourcePreview } from "./repository-file-preview";
import { RepositoryMarkdown } from "./repository-markdown";
import type { RepositoryLinks } from "./types";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RepositoryIdSchema,
  type GitReadQuery,
  type GitReadResult,
} from "@newfront/domain";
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
  const [branch, setBranch] = useState<string>();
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
    branches.find((candidate) => candidate.name === branch) ??
    branches.find((branch) => branch.name === repository.data?.defaultBranch) ??
    branches[0];
  // Content is always read at the immutable commit returned by the branch summary.
  const content = useRead(
    head
      ? { kind: file ? "file" : "tree", commitId: head.commitId, path }
      : { kind: "summary" },
    !!head,
  );
  // The README below a directory listing is read at the same immutable commit.
  const readmePath = (
    content.data?.kind === "tree" && !file
      ? content.data.entries.find(
          (entry) => entry.kind === "file" && /^readme\.md$/i.test(entry.name),
        )?.path
      : undefined
  ) as string | undefined;
  const readmeQuery = useRead(
    head && readmePath
      ? { kind: "file", commitId: head.commitId, path: readmePath }
      : { kind: "summary" },
    !!head && !!readmePath,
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
  const readmeEntry =
    !file && result?.kind === "tree"
      ? result.entries.find(
          (entry) => entry.kind === "file" && /^readme\.md$/i.test(entry.name),
        )
      : undefined;
  const readme = readmeQuery.data;
  const parts = path.split("/").filter(Boolean);
  const links = {
    file: (target: string) =>
      `/repository/${repoId}?path=${encodeURIComponent(target)}&file=true`,
    raw: (target: string) =>
      `/repository/${repoId}?path=${encodeURIComponent(target)}&file=true`,
  };
  return (
    <section>
      <ViewHeader
        title={repository.data.name}
        breadcrumb={<Link to="/repositories">Repositories</Link>}
      />
      <div className="repo-detail">
        <div className="repo-bar">
          <span className="repo-description">
            {repository.data.description}
          </span>
          {head && (
            <>
              <Select
                variant="pill"
                icon={<BranchIcon />}
                aria-label="Repository branch"
                value={head.name}
                onValueChange={setBranch}
                options={branches.map((branch) => ({
                  value: branch.name,
                  label: branch.name,
                }))}
              />
              <span className="repo-commit" title={head.commitId}>
                {head.commitId.slice(0, 7)}
              </span>
            </>
          )}
        </div>
        {repository.data.status !== "ready" ? (
          <PageState
            kind="empty"
            title="Repository setup pending"
            description="Retry setup from Repositories."
          />
        ) : summary.isPending ? (
          <PageLoading label="Loading branches" />
        ) : !head ? (
          <PageState kind="empty" title="Empty repository" />
        ) : (
          <>
            {parts.length > 0 && (
              <nav aria-label="Repository path" className="repo-path">
                <Link
                  to="/repository/$repoId"
                  params={{ repoId }}
                  search={{ path: "", file: false }}
                >
                  {repository.data.name}
                </Link>
                {parts.map((part, index) => (
                  <span key={index} className="contents">
                    <ChevronRightIcon size={12} aria-hidden />
                    {index === parts.length - 1 ? (
                      <span aria-current="page">{part}</span>
                    ) : (
                      <Link
                        to="/repository/$repoId"
                        params={{ repoId }}
                        search={{
                          path: parts.slice(0, index + 1).join("/"),
                          file: false,
                        }}
                      >
                        {part}
                      </Link>
                    )}
                  </span>
                ))}
              </nav>
            )}
            {content.isPending ? (
              <PageLoading label="Loading content" />
            ) : result?.kind === "tree" ? (
              <>
                <ul className="repo-files" aria-label="Repository files">
                  {path && (
                    <li>
                      <Link
                        className="repo-file"
                        to="/repository/$repoId"
                        params={{ repoId }}
                        search={{
                          path: parts.slice(0, -1).join("/"),
                          file: false,
                        }}
                      >
                        <ChevronLeftIcon size={16} />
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
                      <li key={entry.path}>
                        {entry.kind === "submodule" ? (
                          <span className="repo-file" data-kind="submodule">
                            <FolderIcon size={16} />
                            {entry.name}
                            <span className="repo-file-meta">Submodule</span>
                          </span>
                        ) : (
                          <Link
                            className="repo-file"
                            data-kind={entry.kind}
                            to="/repository/$repoId"
                            params={{ repoId }}
                            search={{
                              path: entry.path,
                              file: entry.kind !== "directory",
                            }}
                          >
                            {entry.kind === "directory" ? (
                              <FolderIcon size={16} />
                            ) : (
                              <FileIcon size={16} />
                            )}
                            {entry.name}
                          </Link>
                        )}
                      </li>
                    ))}
                  {!result.entries.length && (
                    <li className="repo-file">This directory is empty.</li>
                  )}
                </ul>
                {readmeEntry && readme?.kind === "file" && (
                  <FilePanel
                    name={readmeEntry.name}
                    content={readme.content}
                    path={readmeEntry.path}
                    links={links}
                  />
                )}
              </>
            ) : result?.kind === "file" ? (
              <FilePanel
                name={parts.at(-1) ?? ""}
                content={result.content}
                path={path}
                links={links}
              />
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
type FileContent = Extract<
  Extract<GitReadResult, { kind: "file" }>["content"],
  { kind: string }
>;
function FilePanel({
  name,
  content,
  path,
  links,
}: {
  name: string;
  content: FileContent;
  path: string;
  links: RepositoryLinks;
}) {
  return (
    <div className="repo-panel">
      <div className="repo-panel-title">{name}</div>
      {content.kind !== "text" ? (
        <p className="p-4 text-sm text-muted-foreground">
          {content.kind === "binary"
            ? "Binary file"
            : "This file is too large to preview."}
        </p>
      ) : /\.md$/i.test(name) ? (
        <RepositoryMarkdown source={content.text} path={path} links={links} />
      ) : (
        <SourcePreview source={content.text} name={name} />
      )}
    </div>
  );
}
