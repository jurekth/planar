import { createFileRoute } from "@tanstack/react-router";
import { IssuePage } from "@/features/work";
export const Route = createFileRoute("/_authenticated/issue/$issueId")({
  component: Page,
});
function Page() {
  return <IssuePage id={Route.useParams().issueId} />;
}
