import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, GitCommitHorizontal } from "lucide-react";
import { commitDiffQuery, commitQuery } from "@/api/commits";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/$owner/$repo/commits/$sha")({ component: CommitDetail });

function splitDiff(diff: string) {
  return diff.split(/(?=^diff --git )/m).filter(Boolean).map(section => {
    const lines = section.trimEnd().split("\n");
    const name = lines.find(line => line.startsWith("+++ b/"))?.slice(6)
      || lines.find(line => line.startsWith("--- a/"))?.slice(6)
      || lines[0].replace(/^diff --git a\/.* b\//, "");
    return { name, lines: lines.slice(1) };
  });
}

function diffLineClass(line: string) {
  if (line.startsWith("@@")) return "bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300";
  if (line.startsWith("+")) return "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200";
  if (line.startsWith("-")) return "bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200";
  if (line.startsWith(" ")) return "text-foreground";
  return "text-muted-foreground";
}

function CommitDetail() {
  const { owner, repo, sha } = Route.useParams();
  const { ref } = Route.useSearch();
  const commit = useQuery(commitQuery(owner, repo, sha));
  const diff = useQuery(commitDiffQuery(owner, repo, sha));
  const files = diff.data ? splitDiff(diff.data) : [];
  const message = commit.data?.commit?.message?.trim() || "Untitled commit";
  const [title, ...body] = message.split("\n");
  const authored = commit.data?.commit?.author?.date || commit.data?.created;

  return (
    <section className="space-y-5">
      <Link to="/$owner/$repo/commits" params={{ owner, repo }} search={{ ref }} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" />Back to history</Link>

      {commit.isPending ? <Skeleton className="h-48 w-full" role="status" aria-label="Loading commit" />
        : commit.isError ? <div role="alert" className="rounded-xl border p-5"><p className="mb-3">{commit.error.message}</p><Button variant="outline" onClick={() => void commit.refetch()}>Try again</Button></div>
        : <header className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="h-1.5 bg-orange-500" />
          <div className="p-6">
            <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-orange-700 dark:text-orange-300"><GitCommitHorizontal className="size-4" aria-hidden="true" />Commit detail</p>
            <h2 className="break-words text-2xl font-semibold">{title}</h2>
            {body.length > 0 && <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{body.join("\n").trim()}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4 text-sm text-muted-foreground">
              <span>{commit.data.commit?.author?.name || "Unknown author"}{authored ? ` · ${new Date(authored).toLocaleString()}` : ""}</span>
              <code className="break-all rounded-md bg-muted px-2 py-1 font-mono text-xs text-foreground">{commit.data.sha || sha}</code>
              <span className="text-emerald-700 dark:text-emerald-400">+{commit.data.stats?.additions ?? 0}</span>
              <span className="text-rose-700 dark:text-rose-400">−{commit.data.stats?.deletions ?? 0}</span>
            </div>
          </div>
        </header>}

      {!commit.isError && !commit.isPending && <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">Changed files <span className="ml-1 text-sm font-normal text-muted-foreground">{commit.data.files?.length ?? files.length}</span></h3>
          <a href={`/api/v1/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/commits/${encodeURIComponent(sha)}.diff`} className={buttonVariants({ variant: "outline", size: "sm" })}><Download className="size-4" aria-hidden="true" />Download diff</a>
        </div>
        {diff.isPending ? <Skeleton className="h-48 w-full" role="status" aria-label="Loading diff" />
          : diff.isError ? <div role="alert" className="rounded-xl border p-5"><p className="mb-3">{diff.error.message}</p><Button variant="outline" onClick={() => void diff.refetch()}>Try again</Button></div>
          : files.length === 0 ? <p className="rounded-xl border p-5 text-sm text-muted-foreground">No textual diff is available for this commit.</p>
          : files.map((file, index) => {
            const status = commit.data.files?.find(item => item.filename === file.name)?.status;
            return <article key={`${file.name}-${index}`} className="overflow-hidden rounded-xl border bg-card shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-3">
                <h4 className="break-all font-mono text-sm font-semibold">{file.name}</h4>
                {status && <span className="rounded-full border bg-background px-2 py-0.5 text-xs capitalize text-muted-foreground">{status}</span>}
              </div>
              <div className="overflow-x-auto py-2 font-mono text-xs leading-5">
                {file.lines.map((line, lineIndex) => <code key={lineIndex} className={`block min-w-max whitespace-pre px-4 ${diffLineClass(line)}`}>{line || " "}</code>)}
              </div>
            </article>;
          })}
      </div>}
    </section>
  );
}
