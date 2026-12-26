import {
  placeName,
  placeOf,
  todoRepeats,
  todoUrgencies,
  type Project,
  type ProjectContent,
  type ProjectPlace,
  type Todo,
  type TodoContent,
  type TodoUrgency,
} from "@newfront/domain";
import { useState } from "react";
import { todayKey } from "./days";
import { repeatLabels } from "./events";
import { writtenLines } from "./lines";
import { useSaveProject } from "./projects";
import { urgencyLabels } from "./todo-sorting";
import { saveProblem, useSaveTodo } from "./todos";

const none = "none";

export type Schedule = Pick<TodoContent, "due" | "repeat">;
export const unscheduled: Schedule = { due: null, repeat: null };
/** How often a todo comes back. A repeat needs a date, so picking one sets today. */
export const repeatChoice = ({ due, repeat }: Schedule) => ({
  value: repeat?.every ?? none,
  options: [
    { value: none, label: "Doesn’t repeat" },
    ...todoRepeats.map((value) => ({ value, label: repeatLabels[value] })),
  ],
  chosen(value: string): Schedule {
    const every = todoRepeats.find((option) => option === value);
    const from = due ?? todayKey();
    return every
      ? { due: from, repeat: { every, from, next: null } }
      : { due, repeat: null };
  },
});

export const urgencyChoice = (urgency: TodoUrgency | null) => ({
  value: urgency ?? none,
  options: [
    { value: none, label: "No urgency", urgency: null },
    ...todoUrgencies.map((value) => ({
      value,
      label: urgencyLabels[value],
      urgency: value,
    })),
  ],
  chosen: (value: string) =>
    todoUrgencies.find((option) => option === value) ?? null,
});

const keyOf = ({ id, milestone }: ProjectPlace) =>
  milestone ? `${id}/${milestone}` : id;
/** A project, or one of its milestones. */
export function projectChoice(place: ProjectPlace | null, projects: Project[]) {
  const places = projects.flatMap((project) =>
    [null, ...project.content.milestones].map((milestone) => ({
      place: { id: project.id, milestone: milestone?.id ?? null },
      label: placeName({ project, milestone }),
    })),
  );
  const current = placeOf(place, projects);
  return {
    value: current
      ? keyOf({
          id: current.project.id,
          milestone: current.milestone?.id ?? null,
        })
      : none,
    options: [
      { value: none, label: "No project" },
      ...places.map(({ place, label }) => ({ value: keyOf(place), label })),
    ],
    chosen: (value: string) =>
      places.find(({ place }) => keyOf(place) === value)?.place ?? null,
  };
}

/** Saves what a form holds, and closes it once that worked. */
function useSubmit<Content>(
  save: (next: Content) => Promise<unknown>,
  onSaved: () => void,
) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(next: Content) {
    setPending(true);
    setError(null);
    try {
      await save(next);
      onSaved();
    } catch (problem) {
      setError(saveProblem(problem));
      setPending(false);
    }
  }
  return { pending, error, submit };
}

/** The form that edits a todo. */
export function useTodoForm(todo: Todo, onClose: () => void) {
  const write = useSaveTodo();
  const [draft, setDraft] = useState(todo.content);
  const { pending, error, submit } = useSubmit(
    (next: TodoContent | null) => write(todo.id, todo, next),
    onClose,
  );
  const title = draft.title.trim();
  const change = (part: Partial<TodoContent>) =>
    setDraft({ ...draft, ...part });
  return {
    draft,
    change,
    /** Keeps the day it was completed when that was only unchecked by mistake. */
    setDone: (done: boolean) =>
      change({ done: done ? (todo.content.done ?? todayKey()) : null }),
    pending,
    error,
    incomplete: !title,
    save() {
      if (title && !pending)
        void submit({
          ...draft,
          title,
          notes: draft.notes.trim(),
          subtodos: writtenLines(draft.subtodos),
        });
    },
    remove: () => void submit(null),
  };
}

/** The form that edits a project, or adds one for null. */
export function useProjectForm(project: Project | null, onSaved: () => void) {
  const write = useSaveProject();
  const [draft, setDraft] = useState<ProjectContent>(
    project?.content ?? { title: "", milestones: [] },
  );
  /** Whether it asks before deleting, which also ends when that fails. */
  const [deleting, setDeleting] = useState(false);
  const { pending, error, submit } = useSubmit(
    (next: ProjectContent | null) =>
      write(project, next).finally(() => setDeleting(false)),
    onSaved,
  );
  const title = draft.title.trim();
  return {
    draft,
    change: (part: Partial<ProjectContent>) => setDraft({ ...draft, ...part }),
    pending,
    error,
    incomplete: !title,
    save() {
      if (title && !pending)
        void submit({ title, milestones: writtenLines(draft.milestones) });
    },
    deleting,
    setDeleting,
    remove: () => void submit(null),
  };
}

/** The form that adds todos, one after another. */
export function useNewTodo(
  /** Whether it was saved. */
  onAdd: (content: TodoContent) => Promise<boolean>,
) {
  const [title, setTitle] = useState("");
  const [schedule, setSchedule] = useState(unscheduled);
  const [urgency, setUrgency] = useState<TodoUrgency | null>(null);
  // Kept for the next one, as todos of a project are often added together.
  const [project, setProject] = useState<ProjectPlace | null>(null);
  const text = title.trim();
  return {
    title,
    setTitle,
    schedule,
    setSchedule,
    urgency,
    setUrgency,
    project,
    setProject,
    incomplete: !text,
    add() {
      setTitle("");
      setSchedule(unscheduled);
      setUrgency(null);
      void onAdd({
        title: text,
        notes: "",
        ...schedule,
        urgency,
        project,
        done: null,
        subtodos: [],
      }).then((saved) => {
        // Gives the text back, unless the next one is already being typed.
        if (!saved) setTitle((current) => current || text);
      });
    },
  };
}
