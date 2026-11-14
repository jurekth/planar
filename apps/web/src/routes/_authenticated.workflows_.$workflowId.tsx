import { createFileRoute } from "@tanstack/react-router";
import { WorkflowPage } from "@/features/automation/workflow-editor";
export const Route = createFileRoute("/_authenticated/workflows_/$workflowId")({
  component: Page,
});
function Page() {
  return <WorkflowPage id={Route.useParams().workflowId} />;
}
