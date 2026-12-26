import {
  useEffect,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Checkbox } from "@newfront/ui/components/checkbox";
import {
  CalendarIcon,
  HabitsIcon,
  LearningIcon,
  MealsIcon,
  PeopleIcon,
  SleepIcon,
  TodoIcon,
} from "@newfront/ui/components/icons";
import { ageDifference } from "@newfront/data/biological-age";
import { timeRange } from "@newfront/data/events";
import { clock, time, type Series } from "@newfront/data/vitals";
import { Habits } from "../home/cards";
import { Intake } from "../wellness/nutrition-facts";
import { Dot } from "../wellness/shared";
import { Arc, Gauge, Meter, Sparkline, Value } from "../wellness/vitals";
import type { HeroProps } from "./landing-page";
import { sampleDashboard, sampleNight } from "./sample";
import "../home/home.css";
import "../timer/timer.css";
import "../todo/todo.css";
import "../wellness/foods.css";
import "./board-hero.css";

/** Where a card lies before the board is tidy: across and down in hundredths of the screen, and its tilt. */
type Mess = [x: number, y: number, tilt: number];
const strewn = ([x, y, tilt]: Mess) =>
  ({
    "--x": `${x}vw`,
    "--y": `${y}svh`,
    "--tilt": `${tilt}deg`,
  }) as CSSProperties;

function BoardCard({
  area,
  mess,
  icon: Icon,
  title,
  children,
}: {
  area: string;
  mess: Mess;
  icon: ComponentType<{ size?: number }>;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      className="panel"
      aria-label={title}
      style={{ gridArea: area, ...strewn(mess) }}
    >
      <header className="card-head">
        <h2 className="card-label">
          <Icon size={15} />
          {title}
        </h2>
      </header>
      {children}
    </section>
  );
}
function Figure({
  area,
  mess,
  series,
  label,
  value,
  note,
  mark,
}: {
  area: string;
  mess: Mess;
  series?: Series;
  label: string;
  value: string;
  note: string;
  mark: ReactNode;
}) {
  return (
    <section
      className="panel score-tile"
      data-series={series}
      style={{ gridArea: area, ...strewn(mess) }}
    >
      <p className="score-text">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{note}</small>
      </p>
      {mark}
    </section>
  );
}

const round = 25 * 60;
/** A focus round that really counts down. */
function Timer() {
  const [left, setLeft] = useState(8 * 60 + 56);
  useEffect(() => {
    const timer = setInterval(
      () => setLeft((seconds) => (seconds > 1 ? seconds - 1 : round)),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  const done = 1 - left / round;
  return (
    <div className="board-ring" data-color="blue">
      <Gauge arcs={<Arc series="habit" radius={91} width={14} length={done} />}>
        <strong>
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </strong>
        until a break
      </Gauge>
      <div className="timer-rounds">
        {[1, done, 0, 0].map((value, i) => (
          <Meter key={i} series="habit" value={value} />
        ))}
      </div>
    </div>
  );
}

function Todos({ titles }: { titles: string[] }) {
  const [done, setDone] = useState(() => titles.slice(0, 1));
  return (
    <ul>
      {titles.map((title) => {
        const checked = done.includes(title);
        return (
          <li key={title}>
            <label
              className="todo-row subtodo"
              data-done={checked ? "" : undefined}
            >
              <Checkbox
                checked={checked}
                onCheckedChange={(now) =>
                  setDone(
                    now
                      ? [...done, title]
                      : done.filter((other) => other !== title),
                  )
                }
              />
              <span>{title}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

/** The app's own cards, strewn about at first, find their places around the claim. */
export function BoardHero({ today, children }: HeroProps) {
  const [{ night, ...sample }] = useState(() => ({
    night: sampleNight(today),
    ...sampleDashboard(today),
  }));
  const activity = sample.scores.find((s) => s.series === "activityScore")!;
  const age = sample.ages.at(-1)!;
  return (
    <div className="board-hero">
      <div className="landing-hero">
        <h1>Your whole life in one place</h1>
        <p>Everything about your days, together and private.</p>
        {children}
      </div>
      <BoardCard
        area="sleep"
        mess={[24, 22, -16]}
        icon={SleepIcon}
        title="Sleep"
      >
        <div className="board-ring">
          <Gauge
            arcs={
              <Arc
                series="sleepScore"
                radius={91}
                width={14}
                length={night.asleep / (8 * 60)}
              />
            }
          >
            <strong>
              <Value>{time(night.asleep)}</Value>
            </strong>
            asleep
          </Gauge>
          <small>
            {clock(night.from)} – {clock(night.from + night.length)}
          </small>
        </div>
      </BoardCard>
      <BoardCard
        area="calendar"
        mess={[-18, 34, 11]}
        icon={CalendarIcon}
        title="Today"
      >
        <ul className="agenda">
          {sample.events
            .filter(({ content }) => content.day === today)
            .map(({ id, content }) => (
              <li key={id}>
                <div data-color={content.color}>
                  <span>
                    <strong>{content.title}</strong>
                    <small>{timeRange(content)}</small>
                  </span>
                </div>
              </li>
            ))}
        </ul>
      </BoardCard>
      <BoardCard
        area="meals"
        mess={[19, 40, 19]}
        icon={MealsIcon}
        title="Meals"
      >
        <Intake amounts={sample.eaten} goals={sample.goals} />
      </BoardCard>
      <BoardCard
        area="timer"
        mess={[-28, 12, -9]}
        icon={LearningIcon}
        title="Learning"
      >
        <Timer />
      </BoardCard>
      <BoardCard area="todo" mess={[31, -14, 13]} icon={TodoIcon} title="Todo">
        <Todos titles={sample.todos.map(({ content }) => content.title)} />
      </BoardCard>
      <BoardCard
        area="habits"
        mess={[-34, -8, -18]}
        icon={HabitsIcon}
        title="Habits"
      >
        <Habits
          habits={sample.habits.slice(0, 5)}
          rows={sample.rows}
          today={today}
        />
      </BoardCard>
      <Figure
        area="reading"
        mess={[40, -46, 24]}
        label="Reading"
        value="35m"
        note="Five days in a row"
        mark={
          <span className="board-streak" data-color="blue">
            {[1, 2, 3, 4, 5].map((level) => (
              <Dot key={level} level={level} />
            ))}
          </span>
        }
      />
      <Figure
        area="activity"
        mess={[36, -38, -21]}
        label="Activity"
        value={String(activity.value)}
        note="Out of 100"
        mark={
          <Gauge
            arcs={
              <Arc
                series="activityScore"
                radius={84}
                width={26}
                length={activity.value / 100}
              />
            }
          />
        }
      />
      <Figure
        area="age"
        mess={[-12, -30, 15]}
        series="biologicalAge"
        label="Biological age"
        value={age.biologicalAge.toFixed(1)}
        note={ageDifference(age)}
        mark={<Sparkline values={sample.ages.map((e) => e.biologicalAge)} />}
      />
      <Figure
        area="birthday"
        mess={[-40, -52, -13]}
        label="Birthday"
        value="Ana"
        note="Turns 34 in 3 days"
        mark={
          <span className="source-icon">
            <PeopleIcon size={18} />
          </span>
        }
      />
    </div>
  );
}
