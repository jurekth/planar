import { toast } from "@/components/toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { createIssue } from "@/api/issues";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/$owner/$repo/issues/new")({
  component: NewIssue,
});

function NewIssue() {
  const { owner, repo } = Route.useParams();
  const { ref } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const mutation = useMutation({
    mutationFn: () => createIssue(owner, repo, title.trim(), body.trim()),
    onSuccess: async (issue) => {
      toast("Issue created");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["issues", owner, repo] }),
        queryClient.invalidateQueries({
          queryKey: ["repository", owner, repo],
        }),
      ]);
      await navigate({
        to: "/$owner/$repo/issues/$number",
        params: { owner, repo, number: String(issue.number) },
        search: { ref },
      });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (title.trim()) mutation.mutate();
  }

  return (
    <section className="content-column">
      <Link
        to="/$owner/$repo/issues"
        params={{ owner, repo }}
        search={{ ref }}
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to issues
      </Link>
      <h2 className="detail-title mt-8 mb-6">New issue</h2>
      <form onSubmit={submit} className="issue-create-form">
        <label htmlFor="issue-title" className="sr-only">
          Title
        </label>
        <Input
          id="issue-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Issue title"
          required
          maxLength={255}
          autoFocus
          variant="title"
        />
        <label htmlFor="issue-body" className="sr-only">
          Description (optional, Markdown supported)
        </label>
        <textarea
          id="issue-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Add description…"
          rows={10}
        />
        <p className="text-xs text-muted-foreground">Markdown supported</p>
        {mutation.isError && (
          <p role="alert" className="text-destructive">
            {mutation.error.message}
          </p>
        )}
        <div className="flex justify-end border-t pt-4">
          <Button type="submit" disabled={mutation.isPending || !title.trim()}>
            <Send className="size-3.5" />
            {mutation.isPending ? "Creating…" : "Create issue"}
          </Button>
        </div>
      </form>
    </section>
  );
}
