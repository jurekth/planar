import { orpc } from "./orpc";
import { useProductWorkspace } from "./workspace";
import type { Project, ProjectContent } from "@newfront/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const byTitle = (projects: Project[]) =>
  projects.toSorted((a, b) => a.content.title.localeCompare(b.content.title));
/** Every project, by name. */
export function useProjects() {
  const { workspaceId } = useProductWorkspace();
  return useQuery(
    orpc.projects.list.queryOptions({
      input: { workspaceId },
      select: byTitle,
    }),
  );
}
export function useSaveProject() {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const queryKey = orpc.projects.list.queryKey({ input: { workspaceId } });
  const save = useMutation(
    orpc.projects.save.mutationOptions({
      networkMode: "always",
      onSuccess: (_, { id, version, next }) =>
        cache.setQueryData(queryKey, (projects) => {
          const others = projects?.filter((project) => project.id !== id);
          return next && others
            ? [...others, { id, version, content: next }]
            : others;
        }),
      onError: () => cache.invalidateQueries({ queryKey }),
    }),
  );
  /** Replaces a project, adds one when `previous` is null, or deletes it for a null `next`. */
  return (previous: Project | null, next: ProjectContent | null) =>
    save.mutateAsync({
      workspaceId,
      id: previous?.id ?? crypto.randomUUID(),
      previous: previous?.version ?? null,
      version: crypto.randomUUID(),
      next,
    });
}
