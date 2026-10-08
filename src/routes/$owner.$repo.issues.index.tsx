import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, CircleDot, MessageCircle, Plus } from "lucide-react";
import { issuesQuery } from "@/api/issues";
import { IssueLabels } from "@/components/issue-content";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/$owner/$repo/issues/")({ component: IssueList });

function IssueList() {
  const { owner, repo } = Route.useParams();
  const { ref, state } = Route.useSearch();
  const selectedState = state || "open";
  const issues = useQuery(issuesQuery(owner, repo, selectedState));

  return <section className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border bg-gradient-to-br from-orange-50 via-background to-sky-50 px-6 py-7 dark:from-orange-950/20 dark:to-sky-950/20">
      <div><p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-orange-700 dark:text-orange-300">Conversation board</p>
        <h2 className="text-2xl font-semibold">Issues</h2>
        <p className="mt-2 text-sm text-muted-foreground">Follow ideas, bugs, and decisions for this project.</p></div>
      <Link to="/$owner/$repo/issues/new" params={{ owner, repo }} search={{ ref }} className={buttonVariants()}><Plus className="size-4" aria-hidden="true" />New issue</Link>
    </header>

    <nav aria-label="Issue status" className="flex w-fit gap-1 rounded-full bg-muted p-1 text-sm">
      <Link to="/$owner/$repo/issues" params={{ owner, repo }} search={{ ref }} className={`rounded-full px-4 py-1.5 transition-colors ${selectedState === "open" ? "bg-background font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground"}`} aria-current={selectedState === "open" ? "page" : undefined}>Open</Link>
      <Link to="/$owner/$repo/issues" params={{ owner, repo }} search={{ ref, state: "closed" }} className={`rounded-full px-4 py-1.5 transition-colors ${selectedState === "closed" ? "bg-background font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground"}`} aria-current={selectedState === "closed" ? "page" : undefined}>Closed</Link>
    </nav>

    {issues.isPending ? <Skeleton className="h-56 w-full" role="status" aria-label="Loading issues" />
      : issues.isError ? <div role="alert" className="rounded-xl border p-5"><p className="mb-3">{issues.error.message}</p><Button variant="outline" onClick={() => void issues.refetch()}>Try again</Button></div>
      : issues.data.length === 0 ? <p className="rounded-xl border p-6 text-sm text-muted-foreground">No {selectedState} issues yet.</p>
      : <ol className="grid gap-3">{issues.data.filter(issue => !issue.pull_request && issue.number).map(issue => (
        <li key={issue.id || issue.number}>
          <Link to="/$owner/$repo/issues/$number" params={{ owner, repo, number: String(issue.number) }} search={{ ref, state }} className="group flex gap-4 rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-orange-300 hover:bg-muted/20 dark:hover:border-orange-800">
            <span className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg ${selectedState === "open" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}><CircleDot className="size-5" aria-hidden="true" /></span>
            <span className="min-w-0 flex-1 space-y-2">
              <span className="flex items-start justify-between gap-3"><span className="min-w-0 font-semibold group-hover:text-orange-700 dark:group-hover:text-orange-300">{issue.title || "Untitled issue"}</span><ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /></span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"><span>#{issue.number} opened by {issue.user?.login || "unknown"}</span>{issue.created_at && <span>{new Date(issue.created_at).toLocaleDateString()}</span>}{(issue.comments ?? 0) > 0 && <span className="inline-flex items-center gap-1"><MessageCircle className="size-3.5" aria-hidden="true" />{issue.comments}</span>}</span>
              <IssueLabels labels={issue.labels} />
            </span>
          </Link>
        </li>
      ))}</ol>}
  </section>;
}
