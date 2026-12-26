import { useState, type CSSProperties } from "react";
import {
  sports,
  weekStart,
  type Sport,
  type WorkoutContent,
  duration,
} from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { PlusIcon, TrophyIcon } from "@newfront/ui/components/icons";
import { EmptyState } from "@newfront/ui/components/presentation";
import { dayDate, formatDay, todayKey, weekTitle } from "@newfront/data/days";
import { useHealth } from "@newfront/data/health";
import { useRecordEditor } from "@newfront/data/records";
import type { Series } from "@newfront/data/vitals";
import { sportLooks } from "@newfront/data/sports";
import {
  blockLabel,
  calendarWeeks,
  exerciseTrend,
  trainingCalendar,
  trainingWeek,
  weekPlan,
  workoutDetails,
} from "@newfront/data/training";
import {
  count,
  dayLevel,
  effortNames,
  headline,
  newBest,
  setText,
  totalMinutes,
  type ExerciseHistory,
  type Workout,
} from "@newfront/data/workouts";
import { WorkoutsArt } from "@/components/illustrations";
import { Segmented } from "@newfront/ui/components/segmented";
import { Select } from "@newfront/ui/components/select";
import { Tooltip } from "@newfront/ui/components/tooltip";
import { DateSteps, DateTitle } from "@/components/date-picker";
import { HeatScroll } from "@/features/dashboard/heat-scroll";
import { useDay } from "@/features/day/use-day";
import { DeleteRecord, RecordScreen } from "@/features/wellness/records";
import { PageHead, useLatestInView } from "@/features/wellness/shared";
import {
  GoogleHealthButton,
  GoogleHealthNote,
} from "@/features/wellness/health-setup";
import { useGoogleHealth } from "@/features/wellness/health-source";
import { TrendChart } from "@/features/wellness/trend-chart";
import { KpiCard, Value } from "@/features/wellness/vitals";
import { WorkoutEditor } from "./workout-editor";
import "./workouts.css";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const month = new Intl.DateTimeFormat("en-US", { month: "short" });
export function WorkoutsPage() {
  const [day, setDay] = useDay();
  const editor = useRecordEditor<WorkoutContent>();
  /** The day a new workout starts on. */
  const [newDay, setNewDay] = useState(day);
  function log(on: string) {
    setNewDay(on);
    editor.open(null);
  }
  return (
    <>
      <RecordScreen
        title="Workouts"
        kind="workout"
        empty={<NoWorkouts onLog={() => log(todayKey())} />}
        dialog={(workouts) =>
          editor.editing && (
            <WorkoutEditor
              {...editor.editing.props}
              workout={editor.editing.record}
              workouts={workouts}
              day={newDay}
              onSave={editor.editing.save}
            />
          )
        }
      >
        {(workouts) => (
          <Training
            day={day}
            onDay={setDay}
            workouts={workouts}
            onOpen={editor.open}
            onLog={log}
          />
        )}
      </RecordScreen>
      {editor.deleting && <DeleteRecord {...editor.deleting} />}
    </>
  );
}

function NoWorkouts({ onLog }: { onLog: () => void }) {
  const google = useGoogleHealth();
  const connected = useHealth().data?.connection?.provider === "google";
  return (
    <EmptyState
      art={<WorkoutsArt />}
      title="No workouts yet"
      description={
        <GoogleHealthNote google={google}>
          Log one to see your training week, trends and personal bests.
        </GoogleHealthNote>
      }
      action={
        <>
          <Button onClick={onLog}>Log workout</Button>
          {google.available && !connected && (
            <GoogleHealthButton google={google} variant="secondary" />
          )}
        </>
      }
    />
  );
}

function Training({
  day,
  onDay,
  workouts: all,
  onOpen,
  onLog,
}: {
  day: string;
  onDay: (day: string) => void;
  workouts: Workout[];
  onOpen: (workout: Workout) => void;
  onLog: (day: string) => void;
}) {
  const today = todayKey();
  const start = weekStart(day);
  const [chosen, setSport] = useState<Sport | null>(null);
  const [view, setView] = useState<"week" | "trends">("week");
  const { options, sport, series, workouts, current, week, ...training } =
    trainingWeek({ all, start, today, chosen });
  const hasTrends = !!training.trends || training.exercises.length > 0;
  const shownView = hasTrends ? view : "week";
  return (
    <>
      <PageHead
        title={
          <DateTitle max={today} value={day} onPick={onDay}>
            {weekTitle(start, today)}
          </DateTitle>
        }
      >
        {hasTrends && (
          <Segmented
            aria-label="Workouts view"
            value={shownView}
            onValueChange={(next) => setView(next as "week" | "trends")}
            options={[
              { value: "week", label: "Week" },
              { value: "trends", label: "Trends" },
            ]}
          />
        )}
        {options.length > 1 && (
          <Select
            aria-label="Sport"
            className="sport-filter"
            value={sport ?? "all"}
            onValueChange={(id) =>
              setSport(id === "all" ? null : (id as Sport))
            }
            options={[
              { value: "all", label: "All sports" },
              ...options.map((id) => {
                const Icon = sportLooks[id].icon;
                return {
                  value: id,
                  label: sports[id].label,
                  icon: <Icon size={15} />,
                };
              }),
            ]}
          />
        )}
        {shownView === "week" && (
          <DateSteps
            unit="week"
            atToday={current}
            atEnd={current}
            onToday={() => onDay(today)}
            onStep={(by) => onDay(training.step(by))}
          />
        )}
        <Button size="sm" onClick={() => onLog(training.logDay)}>
          <PlusIcon size={14} />
          Log workout
        </Button>
      </PageHead>
      {shownView === "week" ? (
        <>
          <div className="hero">
            <WeekChart
              start={start}
              workouts={week}
              before={training.before}
              onOpen={onOpen}
              onLog={onLog}
            />
            <TrainingDays
              start={start}
              workouts={workouts}
              series={series}
              onDay={onDay}
            />
          </div>
          <section className="panel" aria-label="Workouts this week">
            <header className="card-head">
              <h2 className="card-label">Workouts</h2>
            </header>
            {week.length ? (
              <ul>
                {week.map((workout) => (
                  <WorkoutRow
                    key={workout.id}
                    workout={workout}
                    best={newBest(workout, all)}
                    onOpen={() => onOpen(workout)}
                  />
                ))}
              </ul>
            ) : (
              <p className="tracker-empty">{training.empty}</p>
            )}
          </section>
        </>
      ) : (
        <>
          {training.trends && (
            <Trends
              // Another sport is followed by other measures.
              key={sport}
              series={series}
              trends={training.trends}
            />
          )}
          <Exercises histories={training.exercises} />
        </>
      )}
    </>
  );
}

/** Time spent on each day of the week, with a block for each workout. */
function WeekChart({
  start,
  workouts,
  before,
  onOpen,
  onLog,
}: {
  start: string;
  workouts: Workout[];
  before: Workout[];
  onOpen: (workout: Workout) => void;
  onLog: (day: string) => void;
}) {
  const today = todayKey();
  const { days, reach } = weekPlan(start, workouts);
  const total = totalMinutes(workouts);
  return (
    <section className="panel week-card">
      <header className="card-head">
        <h2 className="card-label">Training time</h2>
      </header>
      <p className="hero-figure">
        <strong>
          <Value>{duration(total)}</Value>
        </strong>
        <small>
          {count(workouts.length, "workout")}
          {before.length > 0 && ` · prev ${duration(totalMinutes(before))}`}
        </small>
      </p>
      <ol className="week-days">
        {days.map(({ day, sessions, minutes }) => (
          <li key={day} data-current={day === today}>
            <div>
              {minutes > 0 && <small>{duration(minutes)}</small>}
              {sessions.map((workout) => {
                const { sport, minutes } = workout.content;
                const { icon: Icon, series } = sportLooks[sport];
                const label = blockLabel(workout);
                return (
                  <Tooltip key={workout.id} label={label}>
                    <button
                      type="button"
                      className="week-block"
                      data-series={series}
                      style={{ "--share": minutes / reach } as CSSProperties}
                      aria-label={`${formatDay(day)}: ${label}`}
                      onClick={() => onOpen(workout)}
                    >
                      <Icon size={16} />
                    </button>
                  </Tooltip>
                );
              })}
              {!sessions.length && day <= today && (
                <button
                  type="button"
                  className="week-add"
                  aria-label={`Log a workout on ${formatDay(day)}`}
                  onClick={() => onLog(day)}
                >
                  <PlusIcon size={14} />
                </button>
              )}
            </div>
            <span>
              {weekday.format(dayDate(day))}
              <b>{dayDate(day).getDate()}</b>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Half a year of days, shaded by time. */
function TrainingDays({
  start,
  workouts,
  series,
  onDay,
}: {
  start: string;
  workouts: Workout[];
  series: Series;
  onDay: (day: string) => void;
}) {
  const today = todayKey();
  const { last, weeks, active, streak, minutesOn, label } = trainingCalendar(
    start,
    today,
    workouts,
  );
  const scroller = useLatestInView(last, calendarWeeks);
  return (
    <section className="panel training-days" data-series={series}>
      <header className="card-head">
        <h2 className="card-label">Active days</h2>
        <span>{streak > 1 && `${streak}w streak`}</span>
      </header>
      <p className="hero-figure">
        <strong>{active}</strong>
        <small>{`in ${calendarWeeks}w`}</small>
      </p>
      <HeatScroll
        ref={scroller}
        onSelect={(cell) => {
          if (cell.dataset.day) onDay(cell.dataset.day);
        }}
      >
        <table aria-label="Active days by week">
          <thead>
            <tr>
              {weeks.map((week) => (
                <th key={week.start}>
                  {week.month && (
                    <span>{month.format(dayDate(week.start))}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks[0]!.days.map((name, row) => (
              <tr key={name}>
                {weeks.map((week) => {
                  const day = week.days[row]!;
                  return (
                    <td key={week.start} data-selected={week.start === start}>
                      {day <= today && (
                        <button
                          type="button"
                          className="heat-cell"
                          data-day={day}
                          tabIndex={day === today ? 0 : -1}
                          aria-label={label(day)}
                        >
                          <span
                            className="activity-dot"
                            data-level={dayLevel(minutesOn(day))}
                          />
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </HeatScroll>
    </section>
  );
}

function WorkoutRow({
  workout,
  best,
  onOpen,
}: {
  workout: Workout;
  best: string | null;
  onOpen: () => void;
}) {
  const { content } = workout;
  const { icon: Icon, series } = sportLooks[content.sport];
  const figure = headline(content);
  return (
    <li>
      <button type="button" className="workout-row" onClick={onOpen}>
        <span className="sport-mark" data-series={series}>
          <Icon size={18} />
        </span>
        <span className="workout-name">
          <strong>
            <span>{content.name}</span>
            {best && (
              <em>
                <TrophyIcon size={12} />
                {best}
              </em>
            )}
          </strong>
          <small>
            {/* Takes the place of its column where there is no room for one. */}
            {figure && <span>{figure.value} · </span>}
            {workoutDetails(workout)}
          </small>
        </span>
        <span className="workout-figure">
          {figure && (
            <>
              <strong>{figure.value}</strong>
              <small>{figure.note}</small>
            </>
          )}
        </span>
        <span className="workout-figure">
          <strong>{duration(content.minutes)}</strong>
          <small>
            {content.effort !== null && effortNames[content.effort - 1]}
          </small>
        </span>
      </button>
    </li>
  );
}

/** How a usual week went lately, and what it was made of. */
function Trends({
  series,
  trends: { span, cards },
}: {
  series: Series;
  trends: NonNullable<ReturnType<typeof trainingWeek>["trends"]>;
}) {
  const [selected, setSelected] = useState<string>("time");
  const [picked, setPicked] = useState<string>();
  const shown = cards.find(({ id }) => id === selected) ?? cards[0]!;
  return (
    <>
      <header className="section-head">
        <h2>Weekly averages</h2>
        <span>{span}</span>
      </header>
      <div className="kpis">
        {cards.map(({ id, trend: _, ...card }) => (
          <KpiCard
            key={id}
            {...card}
            series={series}
            selected={id === shown.id}
            onSelect={() => setSelected(id)}
          />
        ))}
      </div>
      <TrendChart
        {...shown.trend}
        series={series}
        selected={picked}
        onSelect={setPicked}
      />
    </>
  );
}

/** Each exercise's heaviest set, and how it moved. */
function Exercises({ histories }: { histories: ExerciseHistory[] }) {
  const [chosen, setChosen] = useState<string>();
  const [picked, setPicked] = useState<string>();
  const shown = histories.find(({ key }) => key === chosen) ?? histories[0];
  if (!shown) return null;
  return (
    <>
      <header className="section-head">
        <h2>Exercises</h2>
      </header>
      <div className="exercises">
        <section className="panel" aria-label="Exercises">
          <ul>
            {histories.map((history) => {
              const last = history.days.at(-1)!;
              return (
                <li key={history.key}>
                  <button
                    type="button"
                    className="exercise-row"
                    aria-pressed={history === shown}
                    onClick={() => {
                      setChosen(history.key);
                      setPicked(undefined);
                    }}
                  >
                    <strong>{history.name}</strong>
                    <span>{setText(last.top)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        <TrendChart
          {...exerciseTrend(shown)}
          selected={picked}
          onSelect={setPicked}
        />
      </div>
    </>
  );
}
