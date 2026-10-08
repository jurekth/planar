import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CircleDot, MessageCircle, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { createIssueComment, issueCommentsQuery, issueQuery, setIssueState, type IssueState } from "@/api/issues";
import { IssueBody, IssueLabels } from "@/components/issue-content";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageState, QueryFailure } from "@/components/page-state";

export const Route = createFileRoute("/$owner/$repo/issues/$number")({ component: IssueDetail });

function IssueDetail() {
  const { owner, repo, number } = Route.useParams();
  const { ref, state } = Route.useSearch();
  const index = Number(number);
  const validNumber = /^[1-9]\d*$/.test(number) && Number.isSafeInteger(index);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const issue = useQuery({ ...issueQuery(owner, repo, index), enabled: validNumber });
  const comments = useQuery({ ...issueCommentsQuery(owner, repo, index), enabled: validNumber });
  const statusMutation = useMutation({
    mutationFn: (next: IssueState) => setIssueState(owner, repo, index, next),
    onSuccess: async (_issue, next) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["issue", owner, repo, index] }),
        queryClient.invalidateQueries({ queryKey: ["issues", owner, repo] }),
        queryClient.invalidateQueries({ queryKey: ["repository", owner, repo] }),
      ]);
      await navigate({ to: "/$owner/$repo/issues/$number", params: { owner, repo, number }, search: { ref, state: next === "closed" ? "closed" : undefined }, replace: true });
    },
  });
  const commentMutation = useMutation({
    mutationFn: (body: string) => createIssueComment(owner, repo, index, body),
    onSuccess: async () => {
      setDraft("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["issue-comments", owner, repo, index] }),
        queryClient.invalidateQueries({ queryKey: ["issue", owner, repo, index] }),
        queryClient.invalidateQueries({ queryKey: ["issues", owner, repo] }),
      ]);
    },
  });

  function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.trim()) commentMutation.mutate(draft.trim());
  }

  return <section className="space-y-5">
    <Link to="/$owner/$repo/issues" params={{ owner, repo }} search={{ ref, state }} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" />Back to issues</Link>

    {!validNumber ? <PageState kind="missing" title="Issue not found" description="Use an issue number from the list." />
      : issue.isPending ? <Skeleton className="h-36 w-full" role="status" aria-label="Loading issue" />
      : issue.isError ? <QueryFailure error={issue.error} onRetry={() => void issue.refetch()} />
      : <>
        <header className="rounded-2xl border bg-card p-6 shadow-sm">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-orange-700 dark:text-orange-300">Issue #{issue.data.number || number}</p>
          <h2 className="break-words text-2xl font-semibold">{issue.data.title || "Untitled issue"}</h2>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${issue.data.state === "closed" ? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200" : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"}`}><CircleDot className="size-3.5" aria-hidden="true" />{issue.data.state === "closed" ? "Closed" : "Open"}</span>
            <span>{issue.data.user?.login || "Unknown author"} opened this {issue.data.created_at && `on ${new Date(issue.data.created_at).toLocaleDateString()}`}</span>
            <span className="inline-flex items-center gap-1"><MessageCircle className="size-4" aria-hidden="true" />{issue.data.comments ?? 0} comments</span>
            <Button variant="outline" size="sm" className="ml-auto" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate(issue.data.state === "closed" ? "open" : "closed")}>{statusMutation.isPending ? "Updating…" : issue.data.state === "closed" ? "Reopen issue" : "Close issue"}</Button>
          </div>
          {statusMutation.isError && <p role="alert" className="mt-3 text-sm text-destructive">{statusMutation.error.message}</p>}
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

            <form onSubmit={submitComment} className="space-y-3 rounded-xl border bg-card p-5">
              <label htmlFor="new-comment" className="text-sm font-semibold">Add to the conversation</label>
              <textarea id="new-comment" value={draft} onChange={event => setDraft(event.target.value)} rows={5} placeholder="Write a comment in Markdown…" className="w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" required />
              {commentMutation.isError && <p role="alert" className="text-sm text-destructive">{commentMutation.error.message}</p>}
              <Button type="submit" disabled={commentMutation.isPending || !draft.trim()}><Send className="size-4" aria-hidden="true" />{commentMutation.isPending ? "Posting…" : "Post comment"}</Button>
            </form>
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
