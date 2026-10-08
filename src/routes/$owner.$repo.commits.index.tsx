import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, GitCommitHorizontal } from "lucide-react";
import { commitsQuery } from "@/api/commits";
import { repositoryQuery } from "@/api/repositories";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/$owner/$repo/commits/")({ component: CommitHistory });

function CommitHistory() {
  const { owner, repo } = Route.useParams();
  const { ref } = Route.useSearch();
  const repository = useQuery(repositoryQuery(owner, repo));
  const selectedRef = ref || repository.data?.default_branch || "main";
  const history = useQuery(commitsQuery(owner, repo, selectedRef));

  return (
    <section className="space-y-5">
      <header className="relative overflow-hidden rounded-2xl bg-slate-900 px-6 py-7 text-white">
        <GitCommitHorizontal className="absolute -right-4 -top-8 size-36 rotate-12 text-white/5" aria-hidden="true" />
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-orange-300">Change log</p>
        <h2 className="text-2xl font-semibold">Commit history</h2>
        <p className="mt-2 text-sm text-slate-300">Follow the work on <span className="font-mono text-white">{selectedRef}</span>.</p>
      </header>

      {history.isPending ? <Skeleton className="h-64 w-full" role="status" aria-label="Loading commits" />
        : history.isError ? <div role="alert" className="rounded-xl border p-5"><p className="mb-3">{history.error.message}</p><Button variant="outline" onClick={() => void history.refetch()}>Try again</Button></div>
        : history.data.length === 0 ? <p className="rounded-xl border p-6 text-sm text-muted-foreground">No commits on this branch yet.</p>
        : (
          <ol className="relative ml-3 border-l-2 border-orange-200 pl-6 dark:border-orange-900">
            {history.data.map(commit => {
              if (!commit.sha) return null;
              const title = commit.commit?.message?.split("\n")[0] || "Untitled commit";
              const time = commit.commit?.author?.date || commit.created;
              return (
                <li key={commit.sha} className="relative pb-4 last:pb-0">
                  <span className="absolute -left-[34px] top-5 size-3 rounded-full border-2 border-orange-500 bg-background" aria-hidden="true" />
                  <Link to="/$owner/$repo/commits/$sha" params={{ owner, repo, sha: commit.sha }} search={{ ref: selectedRef }} className="group flex flex-wrap items-start justify-between gap-4 rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-orange-300 hover:bg-muted/30 dark:hover:border-orange-800">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-semibold group-hover:text-orange-700 dark:group-hover:text-orange-300">{title}<ArrowUpRight className="size-4 shrink-0" aria-hidden="true" /></span>
                      <span className="mt-1 block text-xs text-muted-foreground">{commit.commit?.author?.name || "Unknown author"}{time ? ` · ${new Date(time).toLocaleString()}` : ""}</span>
                    </span>
                    <span className="flex items-center gap-3 text-xs"><code className="rounded-md bg-muted px-2 py-1 font-mono">{commit.sha.slice(0, 7)}</code><span className="text-emerald-700 dark:text-emerald-400">+{commit.stats?.additions ?? 0}</span><span className="text-rose-700 dark:text-rose-400">−{commit.stats?.deletions ?? 0}</span></span>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
    </section>
  );
}
