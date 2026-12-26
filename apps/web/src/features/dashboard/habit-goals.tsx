import type { Goal } from "@newfront/domain";
import { CheckIcon } from "@newfront/ui/components/icons";
import { aim } from "@newfront/data/goal-measures";
import { goalTally, type HabitGoal } from "@newfront/data/habit-goals";
import { Meter } from "../wellness/vitals";

/** Where a goal stands, short enough for a table. */
export function GoalTally({
  goal,
  through,
}: {
  goal: HabitGoal;
  through: string;
}) {
  const { reached, standing, stretch } = goalTally(goal, through);
  return (
    <>
      <span className="habit-tally">
        {reached && <CheckIcon size={12} aria-label="Reached" />}
        {standing}
      </span>{" "}
      <small>{stretch}</small>
    </>
  );
}

/** A habit's goals, each opening its editor. */
export function HabitGoals({
  goals,
  through,
  onOpen,
}: {
  goals: HabitGoal[];
  through: string;
  onOpen: (goal: Goal) => void;
}) {
  if (!goals.length) return null;
  return (
    <ul className="habit-goals" aria-label="Goals">
      {goals.map((entry) => {
        const { goal, counted, progress } = entry;
        return (
          <li key={goal.id}>
            <button onClick={() => onOpen(goal)}>
              <strong>{aim(counted, goal.content)}</strong>
              <Meter
                series={counted.series}
                value={progress.total / goal.content.target}
              />
              <span>
                <GoalTally goal={entry} through={through} />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
