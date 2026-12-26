import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  placeOf,
  type Project,
  type Todo,
  type TodoContent,
} from "@newfront/domain";
import { Button, IconButton } from "@newfront/ui/components/button";
import { PencilIcon, PlusIcon, SortIcon } from "@newfront/ui/components/icons";
import { Input } from "@newfront/ui/components/input";
import { EmptyState } from "@newfront/ui/components/presentation";
import { dayLabel } from "@newfront/data/days";
import { recordId } from "@newfront/data/records";
import { unscheduled, useNewTodo } from "@newfront/data/todo-form";
import { useTodoList } from "@newfront/data/todo-list";
import { sortLabels, todoSorts } from "@newfront/data/todo-sorting";
import { useProjects } from "@newfront/data/projects";
import { useTodos } from "@newfront/data/todos";
import { TodoArt } from "@/components/illustrations";
import { Disclosure } from "@newfront/ui/components/primitives";
import { Select } from "@newfront/ui/components/select";
import { DatePicker } from "@/components/date-picker";
import { QueryFailure } from "@/components/page-state";
import { ViewHeader } from "@/components/view-layout";
import {
  ListLoading,
  PageHead,
  WellnessPage,
} from "@/features/wellness/shared";
import { ProjectDialog } from "./project-dialog";
import { ProjectSelect } from "./project-select";
import { RepeatSelect } from "./repeat-select";
import { TodoDialog } from "./todo-dialog";
import { TodoRow } from "./todo-row";
import { UrgencySelect } from "./urgency-select";
import "./todo.css";

export function TodoPage({
  linked,
}: {
  /** The ID of a todo to open. */
  linked?: string;
}) {
  const query = useTodos();
  const projects = useProjects();
  if (query.data && projects.data)
    return (
      <Todos todos={query.data} projects={projects.data} linked={linked} />
    );
  const failed = [query, projects].filter((q) => q.isError && !q.data);
  if (!failed[0]) return <ListLoading title="Todo" />;
  return (
    <section aria-label="Todo">
      <ViewHeader title="Todo" />
      <QueryFailure
        error={failed[0].error}
        onRetry={() => failed.forEach((q) => void q.refetch())}
      />
    </section>
  );
}

function Todos({
  todos,
  projects,
  linked,
}: {
  todos: Todo[];
  projects: Project[];
  linked?: string;
}) {
  const navigate = useNavigate();
  const { sort, setSort, groups, done, progress, error, write, ...list } =
    useTodoList(todos, projects);
  const [editing, setEditing] = useState(() =>
    todos.find((todo) => todo.id === linked),
  );
  /** The project being edited, or null while one is added. */
  const [project, setProject] = useState<Project | null>();
  const row = (
    todo: Todo,
    day: string | null,
    place: ReturnType<typeof placeOf>,
  ) => (
    <TodoRow
      key={todo.id}
      todo={todo}
      day={day}
      place={place}
      onChange={(part) =>
        void write(todo.id, todo, { ...todo.content, ...part })
      }
      onOpen={() => setEditing(todo)}
    />
  );
  const rows = (items: Todo[]) =>
    items.length > 0 && (
      <ul>
        {items.map((todo) => row(todo, todo.content.due, list.placeIn(todo)))}
      </ul>
    );
  return (
    <WellnessPage title="Todo">
      <PageHead title={list.title}>
        <Select
          aria-label="Sort"
          className="todo-sort"
          variant="pill"
          icon={<SortIcon />}
          value={sort}
          options={todoSorts.map((value) => ({
            value,
            label: sortLabels[value],
          }))}
          onValueChange={setSort}
        />
        <Button size="sm" variant="secondary" onClick={() => setProject(null)}>
          <PlusIcon size={14} />
          New project
        </Button>
      </PageHead>
      <div className="todos">
        <AddTodo
          focused={!todos.length}
          onAdd={(content) => write(recordId(), null, content)}
        />
        {error && (
          <p role="alert" className="tracker-error">
            {error}
          </p>
        )}
        {groups.length > 0 && (
          <div className="todo-groups">
            {groups.map(({ key, title, items, later, project, milestones }) => (
              <section
                key={key}
                className="panel todo-group"
                data-later={later}
                aria-label={title}
              >
                <header>
                  <h2>{title}</h2>
                  {project ? (
                    <span className="project-tools">
                      {progress(project.id)}
                      <IconButton
                        label={`Edit ${title}`}
                        onClick={() => setProject(project)}
                      >
                        <PencilIcon size={14} />
                      </IconButton>
                    </span>
                  ) : (
                    <span>{items.filter((t) => !t.content.done).length}</span>
                  )}
                </header>
                {rows(items)}
                {milestones?.map(({ milestone, items }) => (
                  <section
                    key={milestone.id}
                    className="milestone"
                    aria-label={milestone.title}
                  >
                    <header>
                      <h3>{milestone.title}</h3>
                      {milestone.due && (
                        <time dateTime={milestone.due}>
                          {dayLabel(milestone.due)}
                        </time>
                      )}
                      <span>{progress(project!.id, milestone.id)}</span>
                    </header>
                    {rows(items)}
                  </section>
                ))}
              </section>
            ))}
          </div>
        )}
        {!groups.length && (
          <EmptyState
            art={<TodoArt done={done.length > 0} />}
            title={done.length ? "All done" : "No todos yet"}
            description={
              done.length
                ? undefined
                : "Todos with a due date also show in Calendar."
            }
          />
        )}
        {done.length > 0 && (
          <Disclosure title={`Completed · ${done.length}`}>
            <div className="panel">
              <ul>
                {done.map((todo) =>
                  row(
                    todo,
                    todo.content.done,
                    placeOf(todo.content.project, projects),
                  ),
                )}
              </ul>
            </div>
          </Disclosure>
        )}
      </div>
      {project !== undefined && (
        <ProjectDialog
          project={project}
          // Projects are only listed when sorted by them, so a new one shows up.
          onSaved={() => project || setSort("project")}
          onClose={() => setProject(undefined)}
        />
      )}
      {editing && (
        <TodoDialog
          key={editing.id}
          todo={editing}
          onClose={() => {
            setEditing(undefined);
            if (linked) void navigate({ to: "/todo", replace: true });
          }}
        />
      )}
    </WellnessPage>
  );
}

function AddTodo({
  focused,
  onAdd,
}: {
  /** Ready to type when the screen opens, unless that would raise a touch keyboard. */
  focused: boolean;
  onAdd: (content: TodoContent) => Promise<boolean>;
}) {
  const form = useNewTodo(onAdd);
  const { schedule, setSchedule } = form;
  const input = useRef<HTMLInputElement>(null);
  return (
    <form
      className="todo-add"
      onSubmit={(event) => {
        event.preventDefault();
        if (form.incomplete) return;
        form.add();
        // Ready for the next one, wherever this one was submitted from.
        input.current?.focus();
      }}
    >
      <Input
        ref={input}
        autoFocus={focused && matchMedia("(pointer: fine)").matches}
        aria-label="New todo"
        placeholder="Add a todo"
        maxLength={200}
        value={form.title}
        onChange={(event) => form.setTitle(event.target.value)}
      />
      <DatePicker
        label="Due date"
        placeholder="Due date"
        value={schedule.due}
        onChange={(due) => setSchedule({ ...schedule, due })}
        onClear={() => setSchedule(unscheduled)}
      />
      {schedule.due && <RepeatSelect {...schedule} onChange={setSchedule} />}
      <UrgencySelect urgency={form.urgency} onChange={form.setUrgency} />
      <ProjectSelect place={form.project} onChange={form.setProject} />
      <Button type="submit" disabled={form.incomplete}>
        Add
      </Button>
    </form>
  );
}
