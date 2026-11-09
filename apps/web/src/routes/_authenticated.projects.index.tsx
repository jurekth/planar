import { createFileRoute, Link } from "@tanstack/react-router";
import { fixtureView } from "@/features/workspace";
import { projects } from "@/mocks/planning";
import { ViewHeader } from "@/components/view-layout";
export const Route = createFileRoute("/_authenticated/projects/")({
  component: fixtureView(Projects, "Projects"),
});
function Projects() {
  return (
    <section>
      <ViewHeader title="Projects" />
      {projects.map((project) => (
        <Link
          key={project.id}
          to="/projects/$projectId"
          params={{ projectId: project.id }}
          className="data-row"
        >
          {project.name}
        </Link>
      ))}
    </section>
  );
}
