import { createFileRoute } from "@tanstack/react-router";
import { RunPage } from "@/features/automation/run-view";
export const Route = createFileRoute("/_authenticated/runs_/$runId")({
  component: Page,
});
function Page() {
  return <RunPage id={Route.useParams().runId} />;
}
