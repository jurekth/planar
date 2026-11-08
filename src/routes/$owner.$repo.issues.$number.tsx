import { toast } from "@/components/toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, MessageCircle, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  createIssueComment,
  issueCommentsQuery,
  issueQuery,
  setIssueState,
  type IssueState,
} from "@/api/issues";
import { StatusIcon } from "@/components/status-icon";
import { IssueBody, IssueLabels } from "@/components/issue-content";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageState, QueryFailure } from "@/components/page-state";

export const Route = createFileRoute("/$owner/$repo/issues/$number")({
  component: IssueDetail,
});

function IssueDetail() {
  const { owner, repo, number } = Route.useParams();
  const { ref, state } = Route.useSearch();
  const index = Number(number);
  const validNumber = /^[1-9]\d*$/.test(number) && Number.isSafeInteger(index);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const issue = useQuery({
    ...issueQuery(owner, repo, index),
    enabled: validNumber,
  });
  const comments = useQuery({
    ...issueCommentsQuery(owner, repo, index),
    enabled: validNumber,
  });
  const statusMutation = useMutation({
    mutationFn: (next: IssueState) => setIssueState(owner, repo, index, next),
    onSuccess: async (_issue, next) => {
      toast(next === "closed" ? "Issue closed" : "Issue reopened");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["issue", owner, repo, index],
        }),
        queryClient.invalidateQueries({ queryKey: ["issues", owner, repo] }),
        queryClient.invalidateQueries({
          queryKey: ["repository", owner, repo],
        }),
      ]);
      await navigate({
        to: "/$owner/$repo/issues/$number",
        params: { owner, repo, number },
        search: { ref, state: next === "closed" ? "closed" : undefined },
        replace: true,
      });
    },
  });
  const commentMutation = useMutation({
    mutationFn: (body: string) => createIssueComment(owner, repo, index, body),
    onSuccess: async () => {
      setDraft("");
      toast("Comment posted");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["issue-comments", owner, repo, index],
        }),
        queryClient.invalidateQueries({
          queryKey: ["issue", owner, repo, index],
        }),
        queryClient.invalidateQueries({ queryKey: ["issues", owner, repo] }),
      ]);
    },
  });

  function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.trim()) commentMutation.mutate(draft.trim());
  }

  return (
    <section aria-label="Issue detail">
      <div className="list-toolbar">
        <Link
          to="/$owner/$repo/issues"
          params={{ owner, repo }}
          search={{ ref, state }}
          className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Issues
        </Link>
        <span className="text-muted-foreground">/</span>
        <span>#{number}</span>
      </div>
      {!validNumber ? (
        <PageState
          kind="missing"
          title="Issue not found"
          description="Use an issue number from the list."
        />
      ) : issue.isPending ? (
        <div className="content-column">
          <Skeleton
            className="h-44 w-full"
            role="status"
            aria-label="Loading issue"
          />
        </div>
      ) : issue.isError ? (
        <QueryFailure
          error={issue.error}
          onRetry={() => void issue.refetch()}
        />
      ) : (
        <div className="issue-detail-grid">
          <div className="issue-main">
            <h2 className="detail-title">
              {issue.data.title || "Untitled issue"}
            </h2>
            <div className="issue-description">
              <IssueBody body={issue.data.body} />
            </div>
            <div className="activity-heading">
              <h3>Activity</h3>
              <span>{issue.data.comments ?? 0} comments</span>
            </div>
            <div className="activity-event">
              <Avatar>
                <AvatarImage src={issue.data.user?.avatar_url} alt="" />
                <AvatarFallback>
                  {(issue.data.user?.login || "?").slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <p>
                <span className="text-foreground">
                  {issue.data.user?.login || "Unknown author"}
                </span>{" "}
                created the issue
                {issue.data.created_at && (
                  <time dateTime={issue.data.created_at}>
                    {" "}
                    · {new Date(issue.data.created_at).toLocaleDateString()}
                  </time>
                )}
              </p>
            </div>
            <div aria-label="Issue comments">
              {comments.isPending ? (
                <Skeleton
                  className="h-24 w-full"
                  role="status"
                  aria-label="Loading comments"
                />
              ) : comments.isError ? (
                <QueryFailure
                  error={comments.error}
                  onRetry={() => void comments.refetch()}
                />
              ) : comments.data.length === 0 ? (
                <p className="py-4 text-xs text-muted-foreground">
                  No comments yet.
                </p>
              ) : (
                comments.data.map((comment, position) => (
                  <article
                    key={comment.id || position}
                    className="activity-comment"
                  >
                    <div className="flex items-center gap-2">
                      <Avatar>
                        <AvatarImage src={comment.user?.avatar_url} alt="" />
                        <AvatarFallback>
                          {(comment.user?.login || "?")
                            .slice(0, 2)
                            .toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium">
                        {comment.user?.login || "Unknown author"}
                      </span>
                      {comment.created_at && (
                        <time
                          className="ml-auto text-xs text-muted-foreground"
                          dateTime={comment.created_at}
                        >
                          {new Date(comment.created_at).toLocaleString()}
                        </time>
                      )}
                    </div>
                    <div className="mt-3">
                      <IssueBody body={comment.body} />
                    </div>
                  </article>
                ))
              )}
            </div>
            <form onSubmit={submitComment} className="comment-composer">
              <label htmlFor="new-comment" className="sr-only">
                Add to the conversation
              </label>
              <textarea
                id="new-comment"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                placeholder="Leave a comment…"
                required
              />
              {commentMutation.isError && (
                <p role="alert" className="text-destructive">
                  {commentMutation.error.message}
                </p>
              )}
              <div className="flex justify-end p-2">
                <Button
                  size="sm"
                  type="submit"
                  disabled={commentMutation.isPending || !draft.trim()}
                >
                  <Send className="size-3.5" />
                  {commentMutation.isPending ? "Posting…" : "Post comment"}
                </Button>
              </div>
            </form>
          </div>
          <aside className="issue-properties">
            <h3>Properties</h3>
            <div className="property-value">
              <StatusIcon
                status={issue.data.state === "closed" ? "done" : "queued"}
              />
              <select
                className="property-picker"
                aria-label="Issue status"
                value={issue.data.state === "closed" ? "closed" : "open"}
                disabled={statusMutation.isPending}
                onChange={(event) =>
                  statusMutation.mutate(event.target.value as IssueState)
                }
              >
                <option value="open">Open</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            <div className="property-value">
              <MessageCircle className="size-4 text-muted-foreground" />
              {issue.data.comments ?? 0} comments
            </div>
            <h3>Assignees</h3>
            <p>
              {issue.data.assignees?.length
                ? issue.data.assignees.map((user) => user.login).join(", ")
                : "Unassigned"}
            </p>
            <h3>Labels</h3>
            {issue.data.labels?.length ? (
              <IssueLabels labels={issue.data.labels} />
            ) : (
              <p className="text-muted-foreground">No labels</p>
            )}
            <h3>Actions</h3>
            <Button
              variant="outline"
              size="sm"
              disabled={statusMutation.isPending}
              onClick={() =>
                statusMutation.mutate(
                  issue.data.state === "closed" ? "open" : "closed",
                )
              }
            >
              {statusMutation.isPending
                ? "Updating…"
                : issue.data.state === "closed"
                  ? "Reopen issue"
                  : "Close issue"}
            </Button>
            {statusMutation.isError && (
              <p role="alert" className="mt-2 text-destructive">
                {statusMutation.error.message}
              </p>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
