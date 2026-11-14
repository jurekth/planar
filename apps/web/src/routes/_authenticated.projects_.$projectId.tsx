import { createFileRoute } from "@tanstack/react-router";
import { ProjectPage } from "@/features/automation/project-page";
export const Route = createFileRoute("/_authenticated/projects_/$projectId")({
  component: Page,
});
function Page() {
  return <ProjectPage id={Route.useParams().projectId} />;
}
