import type { Activity, Goal } from "@newfront/domain";
import { quantity } from "@newfront/domain";
import { useEffect, useRef } from "react";
import { Button } from "@newfront/ui/components/button";
import { summarize, weeksOf, type Day } from "@newfront/data/activity";
import { goalsOf, goalSources, measureOf } from "@newfront/data/habit-goals";
import { activityIcon } from "@newfront/data/activity-icon";
import { countable } from "@newfront/data/goal-measures";
import type { Tracker } from "@newfront/data/tracker";
import { useGoalDialogs } from "../goals/goal-dialogs";
import { useLatestInView } from "../wellness/shared";
import { CellPopups, Square, type SquareEditor } from "./cell-popups";
import { HabitGoals } from "./habit-goals";

const weekdays = ["Mon", "", "Wed", "", "Fri", "", ""];

/** One habit over a year, in Monday–Sunday columns. */
export function HabitYear({
  tracker,
  days,
  goals,
  item,
  editor,
  open,
  linked,
  onEdit,
}: {
  tracker: Tracker;
  /** The year, newest first. */
  days: Day[];
  goals: Goal[];
  item: Activity;
  editor: SquareEditor;
  /** Whether the latest day can still be recorded. */
  open: boolean;
  /** Whether it was asked for, and so should be in view. */
  linked: boolean;
  onEdit: () => void;
}) {
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (linked) section.current!.scrollIntoView({ block: "nearest" });
  }, [linked]);
  const Icon = activityIcon(item);
  const latest = days[0]!;
  const own = goalsOf(item, goals, tracker, latest.key);
  const goalDialogs = useGoalDialogs(goalSources(tracker), measureOf(item));
  const scroller = useLatestInView(latest.key, days.length);
  const weeks = weeksOf(days);
  return (
    <section
      ref={section}
      className="panel habit-grid"
      data-color={item.color}
      aria-label={item.name}
      inert={tracker.query.isPlaceholderData}
    >
      <header className="card-head">
        <h2 className="card-label">
          <Icon size={16} />
          {item.name}
        </h2>
        <div className="habit-actions">
          {countable(item) && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => goalDialogs.open(null)}
            >
              {own.length ? "Add goal" : "Set goal"}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onEdit}>
            Edit
          </Button>
        </div>
      </header>
      <dl className="habit-figures">
        {summarize(days, item, open).map(([label, value, unit]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {value} {unit && <span>{unit}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <HabitGoals goals={own} through={latest.key} onOpen={goalDialogs.open} />
      <CellPopups ref={scroller} days={days} items={[item]} editor={editor}>
        <table className="habit-year" aria-label={item.name + " by week"}>
          <thead>
            <tr>
              <th aria-label="Weekday" />
              {weeks.map(({ month }, i) => (
                <th key={i}>{month && <span>{month}</span>}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weekdays.map((name, row) => (
              <tr key={row}>
                <th aria-hidden="true">{name}</th>
                {weeks.map(({ days }, i) => {
                  const day = days[row];
                  return (
                    <td key={i}>
                      {day && (
                        <Square day={day} item={item} first={day === latest} />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </CellPopups>
      {item.kind !== "answer" && (
        <div className="heat-key">
          Less
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className="activity-dot" data-level={n} />
          ))}
          {item.full === null ? "More" : quantity(item, item.full) + " or more"}
        </div>
      )}
      {goalDialogs.dialogs}
    </section>
  );
}
