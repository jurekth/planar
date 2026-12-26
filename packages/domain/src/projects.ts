import { z } from "zod";
import { changeOf } from "./changes";

const day = z.iso
  .date()
  .refine((day) => day >= "1900-01-01" && day < "2200-01-01");
export const maxMilestones = 50;
const milestone = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(100),
  /** The day it should be reached, if one is set. */
  due: day.nullable(),
});
export type Milestone = z.infer<typeof milestone>;
export const projectContent = z.object({
  title: z.string().trim().min(1).max(100),
  /** In the order they are to be reached. */
  milestones: z.array(milestone).max(maxMilestones),
});
export type ProjectContent = z.infer<typeof projectContent>;
export const project = z.object({
  id: z.uuid(),
  version: z.uuid(),
  content: projectContent,
});
export type Project = z.infer<typeof project>;
export const projectChange = changeOf(projectContent);

/**
 * Where a todo belongs. Todos keep pointing at a project or milestone after it is
 * deleted, so deleting one never rewrites them. `placeOf` tells what is left.
 */
export const projectPlace = z.object({
  id: z.uuid(),
  milestone: z.uuid().nullable(),
});
export type ProjectPlace = z.infer<typeof projectPlace>;
/** The project and milestone a place stands for, as far as they still exist. */
export function placeOf(place: ProjectPlace | null, projects: Project[]) {
  const project = projects.find(({ id }) => id === place?.id);
  if (!project) return null;
  const milestone =
    project.content.milestones.find(({ id }) => id === place?.milestone) ??
    null;
  return { project, milestone };
}
export function placeName(place: NonNullable<ReturnType<typeof placeOf>>) {
  const { project, milestone } = place;
  return [project.content.title, ...(milestone ? [milestone.title] : [])].join(
    " › ",
  );
}
