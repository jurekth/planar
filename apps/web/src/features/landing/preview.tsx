import { useState } from "react";
import {
  CalendarIcon,
  HabitsIcon,
  MealsIcon,
  TodoIcon,
} from "@newfront/ui/components/icons";
import { destinations } from "@newfront/data/destinations";
import { dayDate, longDay } from "@newfront/data/days";
import { PlanarMark } from "@/components/planar-mark";
import { Card, Habits, Upcoming } from "../home/cards";
import { TodoRow } from "../todo/todo-row";
import { Intake } from "../wellness/nutrition-facts";
import { ScoreTiles } from "../wellness/score-strip";
import { PageHead, WellnessPage } from "../wellness/shared";
import { sampleDashboard } from "./sample";
import "../wellness/foods.css";

const ignore = () => {};

/** The app on its dashboard. It is a picture: nothing in it can be selected. */
export function Preview({ today }: { today: string }) {
  const [sample] = useState(() => sampleDashboard(today));
  return (
    <figure
      className="landing-preview"
      aria-label="The Planar dashboard with sample data"
    >
      <div className="app-shell" inert>
        <aside className="app-sidebar">
          <div className="workspace-switcher">
            <div className="workspace-trigger">
              <PlanarMark />
              Planar
            </div>
          </div>
          {destinations.map(({ to, label, icon: Icon }) => (
            <span
              key={to}
              className={
                "sidebar-link" + (to === "/dashboard" ? " active" : "")
              }
            >
              <Icon />
              {label}
            </span>
          ))}
        </aside>
        <div className="app-content">
          <WellnessPage title="Dashboard">
            <PageHead title={longDay.format(dayDate(today))} />
            <ScoreTiles
              tiles={sample.scores}
              nutrition={{ value: 84, note: "High · 7 days" }}
            />
            <div className="home-row">
              <Card to="/calendar" icon={CalendarIcon} title="Upcoming">
                <Upcoming events={sample.events} now={sample.now} />
              </Card>
              <Card to="/todo" icon={TodoIcon} title="Todo" aside="2 due">
                <ul>
                  {sample.todos.map((todo) => (
                    <TodoRow
                      key={todo.id}
                      todo={todo}
                      day={todo.content.due}
                      place={null}
                      onChange={ignore}
                      onOpen={ignore}
                    />
                  ))}
                </ul>
              </Card>
            </div>
            <div className="home-row">
              <Card to="/habits" icon={HabitsIcon} title="Habits">
                <Habits
                  habits={sample.habits}
                  rows={sample.rows}
                  today={today}
                />
              </Card>
              <Card to="/meals" icon={MealsIcon} title="Meals">
                <Intake amounts={sample.eaten} goals={sample.goals} />
              </Card>
            </div>
          </WellnessPage>
        </div>
      </div>
    </figure>
  );
}
