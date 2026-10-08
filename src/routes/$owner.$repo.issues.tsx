import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { repositoryQuery } from "@/api/repositories";
import { buttonVariants } from "@/components/ui/button";

export const Route = createFileRoute("/$owner/$repo/issues")({ component: Issues });

function Issues() {
  const { owner, repo } = Route.useParams();
  const { data } = useQuery(repositoryQuery(owner, repo));
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Issues</h2>
      <p className="text-muted-foreground">Track bugs, ideas, and improvements for this repository.</p>
      {data?.html_url && <a href={`${data.html_url}/issues`} className={buttonVariants({ variant: "outline" })}>Browse issues in Forgejo <ExternalLink aria-hidden="true" /></a>}
    </section>
  );
}
