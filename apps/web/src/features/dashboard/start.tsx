import type { Change } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { CheckIcon, PlusIcon } from "@newfront/ui/components/icons";
import { activityIcon } from "@newfront/data/activity-icon";
import { kindHints, useHabitStart } from "@newfront/data/habit-start";
import { HabitsArt } from "@/components/illustrations";
import { Configure } from "./editors";

/** First use: choose which activities become columns. */
export function Start({
  onStart,
  pending,
  error,
}: {
  onStart: (changes: Change[]) => void;
  pending: boolean;
  error: string | null;
}) {
  const { options, chosen, toggle, changes, full, adding, add } =
    useHabitStart();
  return (
    <div className="start">
      <HabitsArt />
      <h2>What do you want to track?</h2>
      <div className="start-options" role="group" aria-label="Activities">
        {options.map((item) => {
          const Icon = activityIcon(item);
          const on = chosen.includes(item.id);
          return (
            <button
              key={item.id}
              aria-pressed={on}
              disabled={pending}
              onClick={() => toggle(item.id)}
            >
              <Icon size={16} />
              <span>{item.name}</span>
              <small>{item.unit ?? kindHints[item.kind]}</small>
              <span className="start-check">
                {on && <CheckIcon size={14} />}
              </span>
            </button>
          );
        })}
        <button disabled={pending || full} onClick={add}>
          <PlusIcon size={16} />
          <span>Add your own</span>
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <Button
        size="lg"
        disabled={pending || !changes.length}
        onClick={() => onStart(changes)}
      >
        {pending ? "Saving…" : "Start tracking"}
      </Button>
      {adding && <Configure {...adding} />}
    </div>
  );
}
