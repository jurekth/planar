import {
  type Milestone,
  type TodoUrgency,
  placeOf,
  type Project,
  type Todo,
  todoUrgencies,
} from "@newfront/domain";
import { todayKey } from "./days";

export const urgencyLabels: Record<TodoUrgency, string> = {
  high: "High urgency",
  medium: "Medium urgency",
  low: "Low urgency",
};
export const todoSorts = ["due", "urgency", "project", "title"] as const;

export type TodoSort = (typeof todoSorts)[number];

export const sortLabels: Record<TodoSort, string> = {
  due: "By due date",
  urgency: "By urgency",
  project: "By project",
  title: "By name",
};

export type TodoGroup = {
  key: string;
  title: string;
  items: Todo[];
  /** Can wait, so it goes beside the other groups where there is room. */
  later?: boolean;
  /** Set when the group is a project, which has its milestones in order. */
  project?: Project;
  milestones?: { milestone: Milestone; items: Todo[] }[];
};

export type Order = (a: Todo, b: Todo) => number;

export const rank = ({ content: { urgency } }: Todo) =>
  urgency ? todoUrgencies.indexOf(urgency) : todoUrgencies.length;

export const byUrgency: Order = (a, b) => rank(a) - rank(b);

export const byDue: Order = (
  { content: { due: a } },
  { content: { due: b } },
) => (a === b ? 0 : !a ? 1 : !b ? -1 : a.localeCompare(b));

export const byTitle: Order = (a, b) =>
  a.content.title.localeCompare(b.content.title);

/** The listed todos in the groups a way of sorting divides them into. */
export function groupTodos(
  todos: Todo[],
  sort: TodoSort,
  projects: Project[],
): TodoGroup[] {
  const ranked = todos.toSorted((a, b) => byUrgency(a, b) || byDue(a, b));
  const group = (title: string, items: Todo[]) => ({
    key: title,
    title,
    items,
  });
  const filled = (groups: TodoGroup[]) =>
    groups.filter(({ items }) => items.length);
  switch (sort) {
    case "due": {
      const today = todayKey();
      const where = (test: (due: string) => boolean) =>
        ranked.filter(({ content: { due } }) => due && test(due));
      return filled([
        group(
          "Overdue",
          where((due) => due < today),
        ),
        group(
          "Today",
          where((due) => due === today),
        ),
        {
          ...group(
            "Upcoming",
            where((due) => due > today),
          ),
          later: true,
        },
        group(
          "No date",
          ranked.filter(({ content }) => !content.due),
        ),
      ]);
    }
    case "urgency":
      return filled(
        [...todoUrgencies, null].map((urgency) =>
          group(
            urgency ? urgencyLabels[urgency] : "No urgency",
            ranked.filter(({ content }) => content.urgency === urgency),
          ),
        ),
      );
    case "project": {
      const placed = ranked.map((todo) => ({
        todo,
        place: placeOf(todo.content.project, projects),
      }));
      const within = (project?: string, milestone?: string) =>
        placed
          .filter(
            ({ place }) =>
              place?.project.id === project &&
              place?.milestone?.id === milestone,
          )
          .map(({ todo }) => todo);
      return [
        // A project is listed even while it is empty, so it can be edited.
        ...projects.map((project) => ({
          key: project.id,
          title: project.content.title,
          items: within(project.id),
          project,
          milestones: project.content.milestones.map((milestone) => ({
            milestone,
            items: within(project.id, milestone.id),
          })),
        })),
        ...filled([group("No project", within())]),
      ];
    }
    case "title":
      return filled([group("All", todos.toSorted(byTitle))]);
  }
}
