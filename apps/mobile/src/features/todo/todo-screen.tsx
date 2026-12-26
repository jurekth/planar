import { dayLabel } from "@newfront/data/days";
import { useProjects } from "@newfront/data/projects";
import { recordId } from "@newfront/data/records";
import { useTodoList } from "@newfront/data/todo-list";
import { sortLabels, todoSorts } from "@newfront/data/todo-sorting";
import { useTodos } from "@newfront/data/todos";
import { placeOf, type Project, type Todo } from "@newfront/domain";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  PencilIcon,
  PlusIcon,
  SortIcon,
} from "@newfront/ui/components/icons";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";
import { Button, IconButton, Problem } from "../../components/controls";
import { Icon } from "../../components/icon";
import { Panel } from "../../components/panel";
import { Empty, Loaded, PageHead, Screen } from "../../components/screen";
import { Text } from "../../components/text";
import { useNavigation } from "../../lib/navigation";
import { useTheme } from "../../lib/theme";
import { ChoiceField } from "./choice-field";
import { NewTodo } from "./new-todo";
import { ProjectDialog } from "./project-dialog";
import { TodoArt } from "./todo-art";
import { TodoDialog } from "./todo-dialog";
import { TodoRow } from "./todo-row";

export function TodoScreen() {
  const { place } = useNavigation();
  const todos = useTodos();
  const projects = useProjects();
  const queries = [todos, projects];
  return (
    <Loaded
      label="your todos"
      query={{
        data: todos.data &&
          projects.data && { todos: todos.data, projects: projects.data },
        isError: queries.some((q) => q.isError && !q.data),
        refetch: () =>
          Promise.all(queries.filter((q) => q.isError).map((q) => q.refetch())),
      }}
    >
      {(data) => <Todos key={place.item} {...data} linked={place.item} />}
    </Loaded>
  );
}

function Todos({
  todos,
  projects,
  linked,
}: {
  todos: Todo[];
  projects: Project[];
  /** The ID of a todo to open. */
  linked?: string;
}) {
  const { replace } = useNavigation();
  const { sort, setSort, groups, done, progress, error, write, ...list } =
    useTodoList(todos, projects);
  const [editing, setEditing] = useState(() =>
    todos.find((todo) => todo.id === linked),
  );
  /** The project being edited, or null while one is added. */
  const [project, setProject] = useState<Project | null>();
  const [showsDone, setShowsDone] = useState(false);
  // The problem is told at the top, which can be far from the todo it is about.
  const screen = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    if (error) screen.current?.scrollTo({ y: 0 });
  }, [error]);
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
  const openRow = (todo: Todo) =>
    row(todo, todo.content.due, list.placeIn(todo));
  return (
    <Screen ref={screen}>
      <PageHead title={list.title}>
        <ChoiceField
          small
          label="Sort"
          icon={SortIcon}
          value={sort}
          options={todoSorts.map((value) => ({
            value,
            label: sortLabels[value],
          }))}
          onChange={setSort}
        />
        <Button
          size="small"
          variant="secondary"
          icon={PlusIcon}
          label="Project"
          accessibilityLabel="New project"
          onPress={() => setProject(null)}
        />
      </PageHead>
      <NewTodo onAdd={(content) => write(recordId(), null, content)} />
      {error && <Problem>{error}</Problem>}
      {groups.map(({ key, title, items, project, milestones }) => (
        <Panel
          key={key}
          title={title}
          style={styles.group}
          aside={
            project ? (
              <View style={styles.tools}>
                <Text size="mini" tone="muted">
                  {progress(project.id)}
                </Text>
                <IconButton
                  label={`Edit ${title}`}
                  icon={PencilIcon}
                  size={16}
                  onPress={() => setProject(project)}
                />
              </View>
            ) : (
              <Text size="mini" tone="muted">
                {items.filter((t) => !t.content.done).length}
              </Text>
            )
          }
        >
          <Rows items={items} row={openRow} />
          {milestones?.map(({ milestone, items }) => (
            <View key={milestone.id} style={styles.milestone}>
              <View style={styles.milestoneHead}>
                <Text
                  accessibilityRole="header"
                  weight="medium"
                  style={styles.shrink}
                >
                  {milestone.title}
                </Text>
                {milestone.due && (
                  <Text size="mini" tone="muted">
                    {dayLabel(milestone.due)}
                  </Text>
                )}
                <Text size="mini" tone="muted">
                  {progress(project!.id, milestone.id)}
                </Text>
              </View>
              <Rows items={items} row={openRow} />
            </View>
          ))}
        </Panel>
      ))}
      {!groups.length && (
        <View style={styles.empty}>
          <TodoArt done={done.length > 0} />
          <Empty
            title={done.length ? "All done" : "No todos yet"}
            hint={
              done.length
                ? undefined
                : "Todos with a due date also show in Calendar."
            }
          />
        </View>
      )}
      {done.length > 0 && (
        <Disclosure
          title={`Completed · ${done.length}`}
          open={showsDone}
          onToggle={() => setShowsDone(!showsDone)}
        />
      )}
      {showsDone && done.length > 0 && (
        <Panel style={styles.group}>
          <Rows
            items={done}
            row={(todo) =>
              row(
                todo,
                todo.content.done,
                placeOf(todo.content.project, projects),
              )
            }
          />
        </Panel>
      )}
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
            if (linked) replace({});
          }}
        />
      )}
    </Screen>
  );
}

/** Rows shown at first, and added each time more are asked for. */
const page = 40;
function Rows({
  items,
  row,
}: {
  items: Todo[];
  row: (todo: Todo) => ReactNode;
}) {
  const [count, setCount] = useState(page);
  if (!items.length) return null;
  return (
    <View>
      {items.slice(0, count).map(row)}
      {items.length > count && (
        <Button
          variant="plain"
          label={`Show ${Math.min(page, items.length - count)} more`}
          onPress={() => setCount(count + page)}
        />
      )}
    </View>
  );
}

function Disclosure({
  title,
  open,
  onToggle,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
}) {
  const { muted } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={onToggle}
      style={styles.disclosure}
    >
      <Icon
        of={open ? ChevronDownIcon : ChevronRightIcon}
        size={16}
        color={muted}
      />
      <Text tone="muted" weight="medium">
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  group: { flexGrow: 0, gap: 4, paddingBottom: 12 },
  tools: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginRight: -10,
    marginVertical: -8,
  },
  milestone: { marginTop: 8 },
  milestoneHead: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    columnGap: 8,
    paddingVertical: 4,
  },
  empty: { alignItems: "center", paddingVertical: 16 },
  disclosure: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
  },
});
