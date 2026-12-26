import type { Goal, GoalContent, GoalMeasure } from "@newfront/domain";
import { Select } from "@newfront/ui/components/select";
import { useGoalDraft } from "@newfront/data/goal-draft";
import type { GoalSources } from "@newfront/data/goal-measures";
import { FigureInput } from "@/components/amount";
import { DatePicker } from "@/components/date-picker";
import { Editor } from "@/features/dashboard/editors";

export function GoalEditor({
  goal,
  only,
  sources,
  onSave,
  ...props
}: Omit<
  Parameters<typeof Editor>[0],
  "title" | "children" | "onSubmit" | "disabled"
> & {
  /** Null for a new goal. */
  goal: Goal | null;
  /** What it counts, where that isn't a choice. */
  only?: GoalMeasure;
  sources: GoalSources;
  onSave: (content: GoalContent) => void;
}) {
  const { title, content, count, workout, target, repeats, dates } =
    useGoalDraft(goal, sources, only);
  return (
    <Editor
      {...props}
      title={title}
      disabled={!content}
      onSubmit={() => content && onSave(content)}
    >
      <div className="figure-rows">
        {count && (
          <label>
            Count
            <Select
              data-autofocus
              aria-label="Count"
              value={count.value}
              onValueChange={count.onChange}
              options={count.options.map(({ icon: Icon, ...option }) => ({
                ...option,
                icon: <Icon size={15} />,
              }))}
            />
          </label>
        )}
        {workout && (
          <>
            <label>
              Sport
              <Select
                aria-label="Sport"
                value={workout.sport.value}
                onValueChange={(value) =>
                  workout.sport.onChange(value as typeof workout.sport.value)
                }
                options={workout.sport.options}
              />
            </label>
            <label>
              Measured in
              <Select
                aria-label="Measured in"
                value={workout.of.value}
                onValueChange={(value) =>
                  workout.of.onChange(value as typeof workout.of.value)
                }
                options={workout.of.options}
              />
            </label>
          </>
        )}
        <label>
          Goal
          <FigureInput
            key={String(target.time)}
            label="Goal"
            autoFocus={!!only}
            value={target.value}
            onChange={target.onChange}
            time={target.time}
            max={target.max}
            placeholder={target.placeholder}
            required
          />
          <small>{target.unit}</small>
        </label>
        <label>
          Repeats
          <Select
            aria-label="Repeats"
            value={repeats.value}
            onValueChange={(value) =>
              repeats.onChange(value as typeof repeats.value)
            }
            options={repeats.options}
          />
        </label>
        {dates && (
          <>
            <div className="goal-date">
              <span>Count from</span>
              <DatePicker
                label="Count from"
                max={dates.value.due ?? undefined}
                value={dates.value.from}
                onChange={(from) => dates.onChange({ ...dates.value, from })}
              />
            </div>
            <div className="goal-date">
              <span>Reach by</span>
              <DatePicker
                label="Reach by"
                placeholder="No date"
                min={dates.value.from}
                value={dates.value.due}
                onChange={(due) => dates.onChange({ ...dates.value, due })}
                onClear={() => dates.onChange({ ...dates.value, due: null })}
              />
            </div>
          </>
        )}
      </div>
    </Editor>
  );
}
