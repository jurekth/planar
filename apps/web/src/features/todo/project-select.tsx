import type { ProjectPlace } from "@newfront/domain";
import { FolderIcon } from "@newfront/ui/components/icons";
import { Select } from "@newfront/ui/components/select";
import { useProjects } from "@newfront/data/projects";
import { projectChoice } from "@newfront/data/todo-form";

/** Picks a project, or one of its milestones. Hidden until there is a project. */
export function ProjectSelect({
  place,
  onChange,
}: {
  place: ProjectPlace | null;
  onChange: (place: ProjectPlace | null) => void;
}) {
  const projects = useProjects().data ?? [];
  if (!projects.length) return null;
  const { value, options, chosen } = projectChoice(place, projects);
  return (
    <Select
      aria-label="Project"
      variant="pill"
      className="project-select"
      icon={<FolderIcon />}
      value={value}
      options={options}
      onValueChange={(value) => onChange(chosen(value))}
    />
  );
}
