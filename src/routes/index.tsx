import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, GitFork, Star } from "lucide-react";
import { api } from "@/api/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const repositories = useQuery({
    queryKey: ["repositories"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/user/repos", {
        params: { query: { limit: 50, order_by: "recentupdate" } }, signal,
      });
      if (!response.ok || error || !data) throw new Error("Could not load your repositories.");
      return data;
    },
    retry: 1,
  });

  return (
    <section className="max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Your repositories</h1>
        <p className="mt-1 text-sm text-muted-foreground">Pick a project to explore its code and activity.</p>
      </div>
      {repositories.isPending ? (
        <Skeleton className="h-40 w-full" role="status" aria-label="Loading repositories" />
      ) : repositories.isError ? (
        <div role="alert" className="rounded-lg border p-6">
          <p className="mb-3">{repositories.error.message}</p>
          <Button variant="outline" onClick={() => void repositories.refetch()}>Try again</Button>
        </div>
      ) : repositories.data.length === 0 ? (
        <p className="rounded-lg border p-6 text-muted-foreground">You don't have any repositories yet.</p>
      ) : (
        <div className="grid gap-4">
          {repositories.data.map(repository => {
            const owner = repository.owner?.login;
            const repo = repository.name;
            if (!owner || !repo) return null;
            return (
              <Card key={repository.id ?? `${owner}/${repo}`}>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <BookOpen className="size-4 text-muted-foreground" aria-hidden="true" />
                    <Link to="/$owner/$repo" params={{ owner, repo }} className="font-semibold text-blue-600 hover:underline dark:text-blue-400">
                      {owner} / {repo}
                    </Link>
                    <Badge variant="outline">{repository.private ? "Private" : "Public"}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  {repository.description && <p className="mb-4 text-sm text-muted-foreground">{repository.description}</p>}
                  <div className="flex flex-wrap items-center gap-5 text-xs text-muted-foreground">
                    {repository.language && <span>{repository.language}</span>}
                    <span className="inline-flex items-center gap-1" aria-label={`${repository.stars_count ?? 0} stars`}><Star className="size-3.5" aria-hidden="true" />{repository.stars_count ?? 0}</span>
                    <span className="inline-flex items-center gap-1" aria-label={`${repository.forks_count ?? 0} forks`}><GitFork className="size-3.5" aria-hidden="true" />{repository.forks_count ?? 0}</span>
                    {repository.updated_at && <span>Updated <time dateTime={repository.updated_at}>{new Date(repository.updated_at).toLocaleDateString()}</time></span>}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
