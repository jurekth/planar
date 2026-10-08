import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { repositoryQuery } from "@/api/repositories";
import { buttonVariants } from "@/components/ui/button";

export const Route = createFileRoute("/$owner/$repo/pulls")({ component: PullRequests });

function PullRequests() {
  const { owner, repo } = Route.useParams();
  const { data } = useQuery(repositoryQuery(owner, repo));
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Pull requests</h2>
      <p className="text-muted-foreground">Review proposed changes and discuss them with your collaborators.</p>
      {data?.html_url && <a href={`${data.html_url}/pulls`} className={buttonVariants({ variant: "outline" })}>Browse pull requests in Forgejo <ExternalLink aria-hidden="true" /></a>}
    </section>
  );
}
