import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { createIssue } from "@/api/issues";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/$owner/$repo/issues/new")({ component: NewIssue });

function NewIssue() {
  const { owner, repo } = Route.useParams();
  const { ref } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const mutation = useMutation({
    mutationFn: () => createIssue(owner, repo, title.trim(), body.trim()),
    onSuccess: async issue => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["issues", owner, repo] }),
        queryClient.invalidateQueries({ queryKey: ["repository", owner, repo] }),
      ]);
      await navigate({ to: "/$owner/$repo/issues/$number", params: { owner, repo, number: String(issue.number) }, search: { ref } });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (title.trim()) mutation.mutate();
  }

  return <section className="mx-auto max-w-3xl space-y-5">
    <Link to="/$owner/$repo/issues" params={{ owner, repo }} search={{ ref }} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" />Back to issues</Link>
    <header className="rounded-2xl border bg-gradient-to-br from-orange-50 to-background p-6 dark:from-orange-950/20">
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-orange-700 dark:text-orange-300">Start a conversation</p>
      <h2 className="text-2xl font-semibold">New issue</h2>
      <p className="mt-2 text-sm text-muted-foreground">Describe what you noticed or what you would like to improve.</p>
    </header>
    <form onSubmit={submit} className="space-y-5 rounded-xl border bg-card p-6 shadow-sm">
      <div className="space-y-2"><label htmlFor="issue-title" className="text-sm font-semibold">Title</label><Input id="issue-title" value={title} onChange={event => setTitle(event.target.value)} placeholder="A short, specific summary" required maxLength={255} autoFocus /></div>
      <div className="space-y-2"><label htmlFor="issue-body" className="text-sm font-semibold">Description <span className="font-normal text-muted-foreground">(optional, Markdown supported)</span></label><textarea id="issue-body" value={body} onChange={event => setBody(event.target.value)} placeholder="Add context, steps, or an idea…" rows={8} className="w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" /></div>
      {mutation.isError && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
      <Button type="submit" disabled={mutation.isPending || !title.trim()}><Send className="size-4" aria-hidden="true" />{mutation.isPending ? "Creating…" : "Create issue"}</Button>
    </form>
  </section>;
}
