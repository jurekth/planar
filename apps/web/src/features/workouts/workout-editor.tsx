import { useState } from "react";
import {
  maxDistance,
  maxExercises,
  maxReps,
  maxSets,
  maxWeight,
  minutesPerDay,
  roundAmount,
  sports,
  type WorkoutContent,
  duration,
} from "@newfront/domain";
import { Button, IconButton } from "@newfront/ui/components/button";
import {
  ChevronDownIcon,
  CloseIcon,
  HistoryIcon,
  PlusIcon,
  TrashIcon,
} from "@newfront/ui/components/icons";
import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import { todayKey } from "@newfront/data/days";
import { bySessions, paceOf, sportLooks } from "@newfront/data/sports";
import {
  blankExercise,
  exerciseSuggestions,
  useWorkoutDraft,
  withNextSet,
  type ExerciseDraft,
  type SetDraft,
} from "@newfront/data/workout-draft";
import {
  effortNames,
  type ExerciseHistory,
  type Workout,
} from "@newfront/data/workouts";
import { Amount, FigureInput } from "@/components/amount";
import { DatePicker } from "@/components/date-picker";
import { Editor } from "@/features/dashboard/editors";

export function WorkoutEditor({
  workout,
  workouts,
  day,
  onSave,
  ...props
}: Omit<Parameters<typeof Editor>[0], "title" | "children" | "onSubmit"> & {
  /** Null for a new workout. */
  workout: Workout | null;
  /** Every workout, latest first, to start from what was done before. */
  workouts: Workout[];
  /** The day a new workout starts on. */
  day: string;
  onSave: (day: string, content: WorkoutContent) => void;
}) {
  const draft = useWorkoutDraft({ workout, workouts, day });
  const { sport, minutes, distance, effort, last } = draft;
  const title = workout ? "Edit workout" : "Log workout";

  if (!sport || draft.choosing)
    return (
      <Editor {...props} title={title} disabled onSubmit={() => undefined}>
        <div className="sport-choices" role="group" aria-label="Sport">
          {bySessions(workouts.map(({ content }) => content.sport)).map(
            (id, i) => {
              const { icon: Icon, series } = sportLooks[id];
              return (
                <button
                  key={id}
                  type="button"
                  data-series={series}
                  data-autofocus={(sport ? id === sport : !i) || undefined}
                  aria-pressed={id === sport}
                  onClick={() => draft.chooseSport(id)}
                >
                  <Icon size={22} />
                  {sports[id].label}
                </button>
              );
            },
          )}
        </div>
      </Editor>
    );

  const { label, measures } = sports[sport];
  const { icon: Icon, series } = sportLooks[sport];
  const pace = paceOf(sport);
  return (
    <Editor
      {...props}
      title={title}
      disabled={!minutes}
      onSubmit={() => onSave(draft.day, draft.content())}
    >
      <div className="editor-name">
        <button
          type="button"
          className="icon-trigger sport-trigger"
          data-series={series}
          aria-label={`Sport: ${label}`}
          title="Change sport"
          disabled={props.pending}
          onClick={draft.changeSport}
        >
          <Icon size={20} />
          <ChevronDownIcon size={14} />
        </button>
        <Input
          aria-label="Name"
          variant="title"
          placeholder={label}
          autoComplete="off"
          maxLength={60}
          value={draft.name}
          onChange={(event) => draft.setName(event.target.value)}
        />
      </div>
      <div data-series={series} className="workout-time">
        <Amount
          // Another sport has another usual length.
          key={sport}
          label="Time"
          value={minutes}
          onChange={draft.setMinutes}
          time
          reach={Math.max(120, last?.content.minutes ?? 0)}
          step={5}
          max={minutesPerDay}
          mark={last?.content.minutes}
          disabled={props.pending}
        >
          {pace && minutes && distance
            ? pace.format(pace.of(minutes, distance))
            : last && `Last time ${duration(last.content.minutes)}`}
        </Amount>
      </div>
      <div className="figure-rows">
        {measures === "distance" && (
          <label>
            <span>Distance</span>
            <FigureInput
              label="Distance"
              placeholder="None"
              max={maxDistance}
              value={distance}
              onChange={(value) =>
                draft.setDistance(
                  value === undefined ? value : roundAmount(value),
                )
              }
            />
            <small>km</small>
          </label>
        )}
        <label>
          <span>Date</span>
          <DatePicker
            label="Date"
            max={todayKey()}
            value={draft.day}
            onChange={draft.setDay}
            disabled={props.pending}
          />
        </label>
      </div>
      {measures === "sets" && (
        <ExerciseList
          exercises={draft.exercises}
          onChange={draft.setExercises}
          histories={draft.histories}
          lastTime={draft.lastTime}
        />
      )}
      <fieldset className="workout-effort" disabled={props.pending}>
        <legend>Effort</legend>
        <div className="common-amounts">
          {effortNames.map((name, i) => (
            <Button
              key={name}
              size="sm"
              variant="secondary"
              aria-pressed={effort === i + 1}
              onClick={() => draft.setEffort(effort === i + 1 ? null : i + 1)}
            >
              {name}
            </Button>
          ))}
        </div>
      </fieldset>
      <Textarea
        aria-label="Notes"
        placeholder="Notes"
        maxLength={5000}
        value={draft.notes}
        onChange={(event) => draft.setNotes(event.target.value)}
      />
    </Editor>
  );
}

function ExerciseList({
  exercises,
  onChange,
  histories,
  lastTime,
}: {
  exercises: ExerciseDraft[];
  onChange: (exercises: ExerciseDraft[]) => void;
  histories: ExerciseHistory[];
  lastTime?: { label: string; run: () => void };
}) {
  /** The exercise just added, whose name takes the focus. */
  const [added, setAdded] = useState<string>();
  const change = (id: string, part: Partial<ExerciseDraft>) =>
    onChange(exercises.map((e) => (e.id === id ? { ...e, ...part } : e)));
  const suggestions = exerciseSuggestions(exercises, histories);
  return (
    <fieldset className="exercise-list">
      <legend>Exercises</legend>
      {exercises.map((exercise) => {
        const { id, name, sets } = exercise;
        const suggested = suggestions.for(name);
        const setSets = (sets: SetDraft[]) => change(id, { sets });
        const update = (set: string, part: Partial<SetDraft>) =>
          setSets(sets.map((s) => (s.id === set ? { ...s, ...part } : s)));
        return (
          <div
            key={id}
            className="exercise"
            role="group"
            aria-label={name || "New exercise"}
          >
            <header>
              <Input
                aria-label="Exercise"
                placeholder="Exercise"
                autoComplete="off"
                autoFocus={id === added}
                required
                pattern=".*\S.*"
                maxLength={60}
                value={name}
                onChange={(event) => change(id, { name: event.target.value })}
              />
              <IconButton
                label={`Remove ${name || "exercise"}`}
                onClick={() => onChange(exercises.filter((e) => e.id !== id))}
              >
                <TrashIcon size={14} />
              </IconButton>
            </header>
            {suggested.length > 0 && (
              <div className="common-amounts">
                {suggested.map((other) => (
                  <Button
                    key={other}
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      change(id, suggestions.pick(exercise, other))
                    }
                  >
                    {other}
                  </Button>
                ))}
              </div>
            )}
            <ol>
              {sets.map((set, i) => (
                <li key={set.id}>
                  <span aria-hidden="true">{i + 1}</span>
                  <label>
                    <FigureInput
                      label={`Set ${i + 1} weight`}
                      placeholder="–"
                      max={maxWeight}
                      value={set.weight}
                      onChange={(weight) =>
                        update(set.id, {
                          weight:
                            weight === undefined ? weight : roundAmount(weight),
                        })
                      }
                    />
                    <small>kg</small>
                  </label>
                  <label>
                    <FigureInput
                      label={`Set ${i + 1} repetitions`}
                      min={1}
                      max={maxReps}
                      required
                      value={set.reps}
                      onChange={(reps) =>
                        update(set.id, {
                          reps: reps === undefined ? reps : Math.round(reps),
                        })
                      }
                    />
                    <small>reps</small>
                  </label>
                  <IconButton
                    label={`Remove set ${i + 1}`}
                    disabled={sets.length === 1}
                    onClick={() => setSets(sets.filter((s) => s !== set))}
                  >
                    <CloseIcon size={14} />
                  </IconButton>
                </li>
              ))}
            </ol>
            <Button
              size="sm"
              variant="ghost"
              disabled={sets.length >= maxSets}
              onClick={() => setSets(withNextSet(sets))}
            >
              <PlusIcon size={14} />
              Add set
            </Button>
          </div>
        );
      })}
      <div className="exercise-actions">
        <Button
          size="sm"
          variant="secondary"
          disabled={exercises.length >= maxExercises}
          onClick={() => {
            const exercise = blankExercise();
            setAdded(exercise.id);
            onChange([...exercises, exercise]);
          }}
        >
          <PlusIcon size={14} />
          Add exercise
        </Button>
        {!exercises.length && lastTime && (
          <Button size="sm" variant="ghost" onClick={lastTime.run}>
            <HistoryIcon size={14} />
            {lastTime.label}
          </Button>
        )}
      </div>
    </fieldset>
  );
}
