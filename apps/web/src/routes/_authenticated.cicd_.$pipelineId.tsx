import { createFileRoute } from "@tanstack/react-router";
import { PipelinePage } from "@/features/cicd/pipeline";
export const Route = createFileRoute("/_authenticated/cicd_/$pipelineId")({
  component: Page,
});
function Page() {
  return <PipelinePage id={Route.useParams().pipelineId} />;
}
