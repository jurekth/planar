import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, GitCommitHorizontal } from "lucide-react";
import { commitDiffQuery, commitQuery } from "@/api/commits";
import { DiffPanels } from "@/components/diff-panels";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryFailure } from "@/components/page-state";

export const Route = createFileRoute("/$owner/$repo/commits/$sha")({
  component: CommitDetail,
});

function CommitDetail() {
  const { owner, repo, sha } = Route.useParams();
  const { ref } = Route.useSearch();
  const commit = useQuery(commitQuery(owner, repo, sha));
  const diff = useQuery(commitDiffQuery(owner, repo, sha));
  const message = commit.data?.commit?.message?.trim() || "Untitled commit";
  const [title, ...body] = message.split("\n");
  const authored = commit.data?.commit?.author?.date || commit.data?.created;

  return (
    <section className="screen-body space-y-6">
      <Link
        to="/$owner/$repo/commits"
        params={{ owner, repo }}
        search={{ ref }}
        className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to history
      </Link>

      {commit.isPending ? (
        <Skeleton
          className="h-48 w-full"
          role="status"
          aria-label="Loading commit"
        />
      ) : commit.isError ? (
        <QueryFailure
          error={commit.error}
          onRetry={() => void commit.refetch()}
        />
      ) : (
        <header className="detail-header">
          <div className="pb-6">
            <p className="mb-2 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground ">
              <GitCommitHorizontal className="size-4" aria-hidden="true" />
              Commit detail
            </p>
            <h2 className="detail-title break-words">{title}</h2>
            {body.length > 0 && (
              <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">
                {body.join("\n").trim()}
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4 text-sm text-muted-foreground">
              <span>
                {commit.data.commit?.author?.name || "Unknown author"}
                {authored ? ` · ${new Date(authored).toLocaleString()}` : ""}
              </span>
              <code className="break-all rounded-md bg-muted px-2 py-1 font-mono text-xs text-foreground">
                {commit.data.sha || sha}
              </code>
              <span className="text-status-verified ">
                +{commit.data.stats?.additions ?? 0}
              </span>
              <span className="text-status-failed ">
                −{commit.data.stats?.deletions ?? 0}
              </span>
            </div>
          </div>
        </header>
      )}

      {!commit.isError && !commit.isPending && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-medium">
              Changed files{" "}
              <span className="ml-1 text-sm font-normal text-muted-foreground">
                {commit.data.files?.length ?? 0}
              </span>
            </h3>
            <a
              href={`/api/v1/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/commits/${encodeURIComponent(sha)}.diff`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Download className="size-4" aria-hidden="true" />
              Download diff
            </a>
          </div>
          {diff.isPending ? (
            <Skeleton
              className="h-48 w-full"
              role="status"
              aria-label="Loading diff"
            />
          ) : diff.isError ? (
            <div role="alert" className="rounded-lg border p-5">
              <p className="mb-3">{diff.error.message}</p>
              <Button variant="outline" onClick={() => void diff.refetch()}>
                Try again
              </Button>
            </div>
          ) : (
            <DiffPanels diff={diff.data} changedFiles={commit.data.files} />
          )}
        </div>
      )}
    </section>
  );
}
