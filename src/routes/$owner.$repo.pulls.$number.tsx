import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Download, GitPullRequest } from "lucide-react";
import { pullDiffQuery, pullFilesQuery, pullQuery } from "@/api/pulls";
import { DiffPanels } from "@/components/diff-panels";
import { IssueBody, IssueLabels } from "@/components/issue-content";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageState, QueryFailure } from "@/components/page-state";

export const Route = createFileRoute("/$owner/$repo/pulls/$number")({
  component: PullDetail,
});

function PullDetail() {
  const { owner, repo, number } = Route.useParams();
  const { ref, state } = Route.useSearch();
  const index = Number(number);
  const validNumber = /^[1-9]\d*$/.test(number) && Number.isSafeInteger(index);
  const pull = useQuery({
    ...pullQuery(owner, repo, index),
    enabled: validNumber,
  });
  const files = useQuery({
    ...pullFilesQuery(owner, repo, index),
    enabled: validNumber,
  });
  const diff = useQuery({
    ...pullDiffQuery(owner, repo, index),
    enabled: validNumber,
  });

  return (
    <section className="screen-body space-y-6">
      <Link
        to="/$owner/$repo/pulls"
        params={{ owner, repo }}
        search={{ ref, state }}
        className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to pull requests
      </Link>

      {!validNumber ? (
        <PageState
          kind="missing"
          title="Pull request not found"
          description="Use a pull request number from the list."
        />
      ) : pull.isPending ? (
        <Skeleton
          className="h-44 w-full"
          role="status"
          aria-label="Loading pull request"
        />
      ) : pull.isError ? (
        <QueryFailure error={pull.error} onRetry={() => void pull.refetch()} />
      ) : (
        <>
          <header className="detail-header">
            <div className="pb-6">
              <p className="mb-2 inline-flex items-center gap-2 text-xs font-medium text-status-review ">
                <GitPullRequest className="size-4" aria-hidden="true" />
                Pull request #{pull.data.number || number}
              </p>
              <h2 className="detail-title break-words">
                {pull.data.title || "Untitled pull request"}
              </h2>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${pull.data.state === "open" ? "bg-status-review/10 text-status-review  " : "bg-muted text-muted-foreground  "}`}
                >
                  {pull.data.merged
                    ? "Merged"
                    : pull.data.state === "open"
                      ? pull.data.draft
                        ? "Draft"
                        : "Open"
                      : "Closed"}
                </span>
                <span>
                  {pull.data.user?.login || "Unknown author"}
                  {pull.data.created_at &&
                    ` · ${new Date(pull.data.created_at).toLocaleDateString()}`}
                </span>
                <span className="inline-flex max-w-full items-center gap-1 break-all rounded-md bg-muted px-2 py-1 font-mono text-xs text-foreground">
                  {pull.data.head?.ref || "head"}
                  <ArrowRight className="size-3 shrink-0" aria-hidden="true" />
                  {pull.data.base?.ref || "base"}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
                <IssueLabels labels={pull.data.labels} />
                <span className="text-muted-foreground">
                  {pull.data.changed_files ?? 0} changed files
                </span>
                <span className="text-status-verified ">
                  +{pull.data.additions ?? 0}
                </span>
                <span className="text-status-failed ">
                  −{pull.data.deletions ?? 0}
                </span>
              </div>
            </div>
          </header>

          <div className="border-b pb-6">
            <h3 className="mb-3 text-xs font-medium text-muted-foreground">
              Description
            </h3>
            <IssueBody body={pull.data.body} />
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-medium">Changed files</h3>
            {files.isPending ? (
              <Skeleton
                className="h-24 w-full"
                role="status"
                aria-label="Loading changed files"
              />
            ) : files.isError ? (
              <div role="alert" className="rounded-lg border p-5">
                <p className="mb-3">{files.error.message}</p>
                <Button variant="outline" onClick={() => void files.refetch()}>
                  Try again
                </Button>
              </div>
            ) : files.data.length === 0 ? (
              <p className="rounded-lg border p-5 text-sm text-muted-foreground">
                No changed files were returned.
              </p>
            ) : (
              <ul className="divide-y overflow-hidden rounded-lg border bg-card">
                {files.data.map(
                  (file) =>
                    file.filename && (
                      <li
                        key={file.filename}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        {file.status !== "removed" ? (
                          <Link
                            to="/$owner/$repo/tree/$"
                            params={{ owner, repo, _splat: file.filename }}
                            search={{ ref: pull.data.head?.ref || ref }}
                            className="break-all font-mono font-medium text-foreground hover:underline"
                          >
                            {file.filename}
                          </Link>
                        ) : (
                          <span className="break-all font-mono font-medium">
                            {file.filename}
                          </span>
                        )}
                        <span className="flex items-center gap-3 text-xs">
                          <span className="capitalize text-muted-foreground">
                            {file.status}
                          </span>
                          <span className="text-status-verified ">
                            +{file.additions ?? 0}
                          </span>
                          <span className="text-status-failed ">
                            −{file.deletions ?? 0}
                          </span>
                        </span>
                      </li>
                    ),
                )}
              </ul>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-medium">Diff</h3>
              <a
                href={`/api/v1/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(number)}.diff`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Download className="size-4" aria-hidden="true" />
                Download diff
              </a>
            </div>
            {diff.isPending ? (
              <Skeleton
                className="h-44 w-full"
                role="status"
                aria-label="Loading pull request diff"
              />
            ) : diff.isError ? (
              <div role="alert" className="rounded-lg border p-5">
                <p className="mb-3">{diff.error.message}</p>
                <Button variant="outline" onClick={() => void diff.refetch()}>
                  Try again
                </Button>
              </div>
            ) : (
              <DiffPanels diff={diff.data} changedFiles={files.data} />
            )}
          </div>
        </>
      )}
    </section>
  );
}
