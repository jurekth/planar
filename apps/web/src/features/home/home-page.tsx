import { useState } from "react";
import { placeOf, type Project, type Todo } from "@newfront/domain";
import {
  CalendarIcon,
  HabitsIcon,
  MealsIcon,
  TodoIcon,
} from "@newfront/ui/components/icons";
import { useDashboard, useOpenTodos } from "@newfront/data/dashboard";
import { dayDate, longDay } from "@newfront/data/days";
import { useNow } from "@newfront/data/now";
import { TodoDialog } from "../todo/todo-dialog";
import { TodoRow } from "../todo/todo-row";
import { Intake } from "../wellness/nutrition-facts";
import { ScoreStrip } from "../wellness/score-strip";
import { PageHead, ScreenLoading, WellnessPage } from "../wellness/shared";
import { ViewHeader } from "@/components/view-layout";
import { Card, Habits, More, Upcoming } from "./cards";
import { Welcome } from "./welcome";
import "../calendar/calendar.css";
import "../wellness/foods.css";
import "./home.css";

/** Today at a glance. Each card opens the screen it sums up. */
export function HomePage() {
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
    habits,
    eaten,
    goals,
  } = useDashboard(now);
  if (state !== "summary")
    return (
      <section aria-label="Dashboard">
        <ViewHeader title="Dashboard" />
        {state === "welcome" ? (
          <Welcome />
        ) : (
          <ScreenLoading title="Dashboard" />
        )}
      </section>
    );
  return (
    <WellnessPage title="Dashboard">
      <PageHead title={longDay.format(dayDate(today))} />
      <ScoreStrip />
      <div className="home-row">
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
      </div>
      <div className="home-row">
        <Card to="/habits" icon={HabitsIcon} title="Habits" queries={[tracker]}>
          {tracker.data && (
            <Habits habits={habits} rows={tracker.data.rows} today={today} />
          )}
        </Card>
        <Card
          to="/meals"
          icon={MealsIcon}
          title="Nutrition"
          queries={[records]}
        >
          {records.data && <Intake amounts={eaten} goals={goals} />}
        </Card>
      </div>
    </WellnessPage>
  );
}

/** Open todos, the most pressing first. */
function Todos({ todos, projects }: { todos: Todo[]; projects: Project[] }) {
  const { shown, more, error, change } = useOpenTodos(todos, projects);
  const [editing, setEditing] = useState<Todo>();
  return (
    <>
      {error && (
        <p role="alert" className="tracker-error">
          {error}
        </p>
      )}
      {!shown.length && <p className="tracker-empty">Nothing to do</p>}
      <ul>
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
      </ul>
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
