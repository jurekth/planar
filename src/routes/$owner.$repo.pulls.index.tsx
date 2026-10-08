import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, GitPullRequest } from "lucide-react";
import { pullsQuery } from "@/api/pulls";
import { IssueLabels } from "@/components/issue-content";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/$owner/$repo/pulls/")({ component: PullList });

function PullList() {
  const { owner, repo } = Route.useParams();
  const { ref, state } = Route.useSearch();
  const selectedState = state || "open";
  const pulls = useQuery(pullsQuery(owner, repo, selectedState));

  return <section className="space-y-5">
    <header className="relative overflow-hidden rounded-2xl border bg-slate-900 px-6 py-7 text-white">
      <GitPullRequest className="absolute -right-3 -top-9 size-36 rotate-12 text-white/5" aria-hidden="true" />
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-orange-300">Review desk</p>
      <h2 className="text-2xl font-semibold">Pull requests</h2>
      <p className="mt-2 text-sm text-slate-300">See what is proposed before it joins the project.</p>
    </header>

    <nav aria-label="Pull request status" className="flex w-fit gap-1 rounded-full bg-muted p-1 text-sm">
      <Link to="/$owner/$repo/pulls" params={{ owner, repo }} search={{ ref }} className={`rounded-full px-4 py-1.5 transition-colors ${selectedState === "open" ? "bg-background font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground"}`} aria-current={selectedState === "open" ? "page" : undefined}>Open</Link>
      <Link to="/$owner/$repo/pulls" params={{ owner, repo }} search={{ ref, state: "closed" }} className={`rounded-full px-4 py-1.5 transition-colors ${selectedState === "closed" ? "bg-background font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground"}`} aria-current={selectedState === "closed" ? "page" : undefined}>Closed</Link>
    </nav>

    {pulls.isPending ? <Skeleton className="h-44 w-full" role="status" aria-label="Loading pull requests" />
      : pulls.isError ? <div role="alert" className="rounded-xl border p-5"><p className="mb-3">{pulls.error.message}</p><Button variant="outline" onClick={() => void pulls.refetch()}>Try again</Button></div>
      : pulls.data.length === 0 ? <p className="rounded-xl border p-6 text-sm text-muted-foreground">No {selectedState} pull requests yet.</p>
      : <ol className="grid gap-3">{pulls.data.map(pull => pull.number && <li key={pull.id || pull.number}>
        <Link to="/$owner/$repo/pulls/$number" params={{ owner, repo, number: String(pull.number) }} search={{ ref, state }} className="group block rounded-xl border bg-card p-5 shadow-sm transition-colors hover:border-orange-300 hover:bg-muted/20 dark:hover:border-orange-800">
          <span className="flex items-start justify-between gap-3"><span className="flex min-w-0 items-start gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"><GitPullRequest className="size-5" aria-hidden="true" /></span><span className="min-w-0"><span className="block break-words font-semibold group-hover:text-orange-700 dark:group-hover:text-orange-300">{pull.title || "Untitled pull request"}{pull.draft && <span className="ml-2 text-xs font-normal text-muted-foreground">Draft</span>}</span><span className="mt-1 block text-xs text-muted-foreground">#{pull.number} by {pull.user?.login || "unknown"}{pull.created_at && ` · ${new Date(pull.created_at).toLocaleDateString()}`}</span></span></span><ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /></span>
          <span className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs"><span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 font-mono">{pull.head?.ref || "head"}<ArrowRight className="size-3" aria-hidden="true" />{pull.base?.ref || "base"}</span><span className="text-muted-foreground">{pull.changed_files ?? 0} files</span><span className="text-emerald-700 dark:text-emerald-400">+{pull.additions ?? 0}</span><span className="text-rose-700 dark:text-rose-400">−{pull.deletions ?? 0}</span><IssueLabels labels={pull.labels} /></span>
        </Link>
      </li>)}</ol>}
  </section>;
}
