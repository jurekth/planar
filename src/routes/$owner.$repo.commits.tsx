import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { repositoryQuery } from "@/api/repositories";
import { buttonVariants } from "@/components/ui/button";

export const Route = createFileRoute("/$owner/$repo/commits")({ component: Commits });

function Commits() {
  const { owner, repo } = Route.useParams();
  const { ref } = Route.useSearch();
  const { data } = useQuery(repositoryQuery(owner, repo));
  const branch = ref || data?.default_branch || "main";
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Commit history</h2>
      <p className="text-muted-foreground">Explore the changes on <span className="font-mono">{branch}</span>.</p>
      {data?.html_url && <a href={`${data.html_url}/commits/branch/${branch.split("/").map(encodeURIComponent).join("/")}`} className={buttonVariants({ variant: "outline" })}>Browse commits in Forgejo <ExternalLink aria-hidden="true" /></a>}
    </section>
  );
}
