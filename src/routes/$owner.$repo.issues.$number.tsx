import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CircleDot, MessageCircle } from "lucide-react";
import { issueCommentsQuery, issueQuery } from "@/api/issues";
import { IssueBody, IssueLabels } from "@/components/issue-content";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/$owner/$repo/issues/$number")({ component: IssueDetail });

function IssueDetail() {
  const { owner, repo, number } = Route.useParams();
  const { ref, state } = Route.useSearch();
  const index = Number(number);
  const issue = useQuery(issueQuery(owner, repo, index));
  const comments = useQuery(issueCommentsQuery(owner, repo, index));

  return <section className="space-y-5">
    <Link to="/$owner/$repo/issues" params={{ owner, repo }} search={{ ref, state }} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" />Back to issues</Link>

    {issue.isPending ? <Skeleton className="h-36 w-full" role="status" aria-label="Loading issue" />
      : issue.isError ? <div role="alert" className="rounded-xl border p-5"><p className="mb-3">{issue.error.message}</p><Button variant="outline" onClick={() => void issue.refetch()}>Try again</Button></div>
      : <>
        <header className="rounded-2xl border bg-card p-6 shadow-sm">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-orange-700 dark:text-orange-300">Issue #{issue.data.number || number}</p>
          <h2 className="break-words text-2xl font-semibold">{issue.data.title || "Untitled issue"}</h2>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${issue.data.state === "closed" ? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200" : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"}`}><CircleDot className="size-3.5" aria-hidden="true" />{issue.data.state === "closed" ? "Closed" : "Open"}</span>
            <span>{issue.data.user?.login || "Unknown author"} opened this {issue.data.created_at && `on ${new Date(issue.data.created_at).toLocaleDateString()}`}</span>
            <span className="inline-flex items-center gap-1"><MessageCircle className="size-4" aria-hidden="true" />{issue.data.comments ?? 0} comments</span>
          </div>
        </header>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_15rem]">
          <div className="space-y-4">
            <article className="overflow-hidden rounded-xl border bg-card">
              <div className="flex items-center gap-3 border-b bg-muted/30 px-4 py-3">
                <Avatar><AvatarImage src={issue.data.user?.avatar_url} alt="" /><AvatarFallback>{(issue.data.user?.login || "?").slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
                <div className="text-sm"><strong>{issue.data.user?.login || "Unknown author"}</strong><span className="ml-2 text-xs text-muted-foreground">opened this issue</span></div>
              </div>
              <div className="p-5"><IssueBody body={issue.data.body} /></div>
            </article>

            <div className="space-y-3" aria-label="Issue comments">
              <h3 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Conversation</h3>
              {comments.isPending ? <Skeleton className="h-28 w-full" role="status" aria-label="Loading comments" />
                : comments.isError ? <div role="alert" className="rounded-xl border p-5"><p className="mb-3">{comments.error.message}</p><Button variant="outline" onClick={() => void comments.refetch()}>Try again</Button></div>
                : comments.data.length === 0 ? <p className="rounded-xl border p-5 text-sm text-muted-foreground">No comments yet.</p>
                : comments.data.map((comment, position) => <article key={comment.id || position} className="overflow-hidden rounded-xl border bg-card">
                  <div className="flex items-center gap-3 border-b bg-muted/30 px-4 py-3">
                    <Avatar><AvatarImage src={comment.user?.avatar_url} alt="" /><AvatarFallback>{(comment.user?.login || "?").slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
                    <div className="flex flex-wrap items-baseline gap-x-2 text-sm"><strong>{comment.user?.login || "Unknown author"}</strong>{comment.created_at && <time className="text-xs text-muted-foreground" dateTime={comment.created_at}>{new Date(comment.created_at).toLocaleString()}</time>}</div>
                  </div>
                  <div className="p-5"><IssueBody body={comment.body} /></div>
                </article>)}
            </div>
          </div>

          <aside className="rounded-xl border bg-muted/20 p-4 text-sm">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Labels</h3>
            {issue.data.labels?.length ? <IssueLabels labels={issue.data.labels} /> : <p className="text-muted-foreground">None</p>}
            <h3 className="mb-3 mt-6 border-t pt-4 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Assignees</h3>
            {issue.data.assignees?.length ? <p>{issue.data.assignees.map(user => user.login).join(", ")}</p> : <p className="text-muted-foreground">Unassigned</p>}
          </aside>
        </div>
      </>}
  </section>;
}
