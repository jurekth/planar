import { useDashboard, useOpenTodos } from "@newfront/data/dashboard";
import { dayDate, longDay } from "@newfront/data/days";
import { useNow } from "@newfront/data/now";
import { placeOf, type Project, type Todo } from "@newfront/domain";
import {
  CalendarIcon,
  HabitsIcon,
  MealsIcon,
  TodoIcon,
} from "@newfront/ui/components/icons";
import { useState } from "react";
import { View } from "react-native";
import { Problem } from "../../components/controls";
import { PageHead, Screen, Skeleton } from "../../components/screen";
import { Text } from "../../components/text";
import { Intake } from "../meals/nutrition-facts";
import { StartTimer } from "../timer/start-timer";
import { TodoDialog } from "../todo/todo-dialog";
import { TodoRow } from "../todo/todo-row";
import { Card, Habits, More, Upcoming } from "./cards";
import { ScoreStrip } from "./score-strip";
import { Welcome } from "./welcome";

/** Today at a glance. Each card opens the screen it sums up. */
export function HomeScreen() {
  const now = useNow();
  const {
    today,
    state,
    events,
    todos,
    projects,
    tracker,
    records,
    due,
    eaten,
    goals,
  } = useDashboard(now);
  if (state === "loading") return <Skeleton label="Loading dashboard" />;
  if (state === "welcome") return <Welcome />;
  return (
    <Screen>
      <PageHead title={longDay.format(dayDate(today))}>
        <StartTimer />
      </PageHead>
      <ScoreStrip today={today} />
      <Card
        to="/calendar"
        icon={CalendarIcon}
        title="Upcoming"
        queries={[events]}
      >
        {events.data && <Upcoming events={events.data} now={now} />}
      </Card>
      <Card
        to="/todo"
        icon={TodoIcon}
        title="Todo"
        aside={due}
        queries={[todos, projects]}
      >
        {todos.data && projects.data && (
          <Todos todos={todos.data} projects={projects.data} />
        )}
      </Card>
      <Card to="/habits" icon={HabitsIcon} title="Habits" queries={[tracker]}>
        {tracker.data && <Habits key={today} today={today} />}
      </Card>
      <Card to="/meals" icon={MealsIcon} title="Nutrition" queries={[records]}>
        {records.data && <Intake amounts={eaten} goals={goals} />}
      </Card>
    </Screen>
  );
}

/** Open todos, the most pressing first. */
function Todos({ todos, projects }: { todos: Todo[]; projects: Project[] }) {
  const { shown, more, error, change } = useOpenTodos(todos, projects);
  const [editing, setEditing] = useState<Todo>();
  return (
    <>
      {error && <Problem>{error}</Problem>}
      {!shown.length && <Text tone="muted">Nothing to do</Text>}
      {!!shown.length && (
        <View>
          {shown.map((todo) => (
            <TodoRow
              key={todo.id}
              // Subtodos are left to the todo itself.
              todo={{ ...todo, content: { ...todo.content, subtodos: [] } }}
              day={todo.content.due}
              place={placeOf(todo.content.project, projects)}
              onChange={(part) => change(todo, part)}
              onOpen={() => setEditing(todo)}
            />
          ))}
        </View>
      )}
      <More to="/todo" count={more} />
      {editing && (
        <TodoDialog
          key={editing.id}
          todo={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
