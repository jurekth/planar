import {
  duration,
  maxDistance,
  maxExercises,
  maxReps,
  maxSets,
  maxWeight,
  minutesPerDay,
  roundAmount,
  sports,
  type WorkoutContent,
} from "@newfront/domain";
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
import {
  ChevronDownIcon,
  CloseIcon,
  HistoryIcon,
  PlusIcon,
  TrashIcon,
} from "@newfront/ui/components/icons";
import { useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Amount, FigureInput } from "../../components/amount";
import {
  Button,
  Chip,
  Field,
  IconButton,
  Row,
} from "../../components/controls";
import { soft } from "../../components/figures";
import { Icon } from "../../components/icon";
import { Columns } from "../../components/panel";
import { DatePicker } from "../../components/pickers";
import { Editor } from "../../components/sheet";
import { fonts, Heading, Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { useToday } from "../../lib/today";

/** Tells a figure's own problem apart from the others in the form. */
type Report = (field: string, problem: string | undefined) => void;

export function WorkoutEditor({
  workout,
  workouts,
  day,
  onSave,
  ...props
}: Omit<ComponentProps<typeof Editor>, "title" | "children" | "onSubmit"> & {
  /** Null for a new workout. */
  workout: Workout | null;
  /** Every workout, latest first, to start from what was done before. */
  workouts: Workout[];
  /** The day a new workout starts on. */
  day: string;
  onSave: (day: string, content: WorkoutContent) => void;
}) {
  const theme = useTheme();
  const today = useToday();
  const draft = useWorkoutDraft({ workout, workouts, day });
  const { sport, minutes, distance, effort, last } = draft;
  /** Why typed figures can't be used, by field. */
  const [problems, setProblems] = useState<Record<string, string | undefined>>(
    {},
  );
  const [tried, setTried] = useState(false);
  const title = workout ? "Edit workout" : "Log workout";

  if (!sport || draft.choosing)
    return (
      <Editor {...props} title={title} disabled onSubmit={() => undefined}>
        <Columns count={4} gap={8}>
          {bySessions(workouts.map(({ content }) => content.sport)).map(
            (id) => {
              const { icon, series } = sportLooks[id];
              const color = theme.series[series];
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: id === sport }}
                  onPress={() => draft.chooseSport(id)}
                  style={({ pressed }) => [
                    styles.sport,
                    {
                      backgroundColor:
                        pressed || id === sport ? soft(color) : theme.control,
                    },
                  ]}
                >
                  <Icon of={icon} size={24} color={color} />
                  <Text size="micro" weight="medium" numberOfLines={1}>
                    {sports[id].label}
                  </Text>
                </Pressable>
              );
            },
          )}
        </Columns>
      </Editor>
    );

  const { label, measures } = sports[sport];
  const { icon, series } = sportLooks[sport];
  const color = theme.series[series];
  const pace = paceOf(sport);
  // Only what is still on the form counts.
  const unusable =
    measures === "distance"
      ? distance === undefined && problems.distance
      : measures === "sets" &&
        draft.exercises
          .flatMap(({ sets }) => sets)
          .map(
            ({ id, weight, reps }) =>
              (weight === undefined && problems[id + "weight"]) ||
              (reps === undefined && problems[id + "reps"]),
          )
          .find(Boolean);
  const incomplete =
    measures === "sets" &&
    draft.exercises.some(
      ({ name, sets }) =>
        !name.trim() || sets.some(({ reps }) => reps === undefined),
    );
  return (
    <Editor
      {...props}
      title={title}
      disabled={!minutes || !!unusable}
      error={
        unusable ||
        (tried && incomplete
          ? "Name every exercise and enter the repetitions of each set."
          : props.error)
      }
      onSubmit={() => {
        setTried(true);
        if (!incomplete) onSave(draft.day, draft.content());
      }}
    >
      <View style={styles.name}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sport: ${label}`}
          accessibilityHint="Change sport"
          disabled={props.pending}
          onPress={() => {
            // Text that couldn’t be used goes away with its field.
            setProblems({});
            draft.changeSport();
          }}
          style={[styles.trigger, { backgroundColor: soft(color) }]}
        >
          <Icon of={icon} size={22} color={color} />
          <Icon of={ChevronDownIcon} size={14} color={color} />
        </Pressable>
        <Field
          accessibilityLabel="Name"
          placeholder={label}
          maxLength={60}
          value={draft.name}
          onChangeText={draft.setName}
          style={styles.fill}
        />
      </View>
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
        color={color}
        disabled={props.pending}
      >
        {pace && minutes && distance
          ? pace.format(pace.of(minutes, distance))
          : last && `Last time ${duration(last.content.minutes)}`}
      </Amount>
      <View>
        {measures === "distance" && (
          <Row label="Distance">
            <View style={styles.unit}>
              <FigureInput
                label="Distance"
                placeholder="None"
                max={maxDistance}
                value={distance}
                onProblem={(problem) =>
                  setProblems({ ...problems, distance: problem })
                }
                onChange={(value) =>
                  draft.setDistance(
                    value === undefined ? value : roundAmount(value),
                  )
                }
              />
              <Text tone="muted">km</Text>
            </View>
          </Row>
        )}
        <Row label="Date">
          <DatePicker
            label="Date"
            max={today}
            value={draft.day}
            onChange={draft.setDay}
            disabled={props.pending}
          />
        </Row>
      </View>
      {measures === "sets" && (
        <ExerciseList
          exercises={draft.exercises}
          onChange={draft.setExercises}
          onProblem={(field, problem) =>
            setProblems({ ...problems, [field]: problem })
          }
          histories={draft.histories}
          lastTime={draft.lastTime}
        />
      )}
      <View style={styles.section}>
        <Heading size="small">Effort</Heading>
        <View style={styles.chips}>
          {effortNames.map((name, i) => (
            <Chip
              key={name}
              label={name}
              selected={effort === i + 1}
              disabled={props.pending}
              onPress={() => draft.setEffort(effort === i + 1 ? null : i + 1)}
            />
          ))}
        </View>
      </View>
      <Field
        multiline
        accessibilityLabel="Notes"
        placeholder="Notes"
        maxLength={5000}
        value={draft.notes}
        onChangeText={draft.setNotes}
      />
    </Editor>
  );
}

function ExerciseList({
  exercises,
  onChange,
  onProblem,
  histories,
  lastTime,
}: {
  exercises: ExerciseDraft[];
  onChange: (exercises: ExerciseDraft[]) => void;
  onProblem: Report;
  histories: ExerciseHistory[];
  lastTime?: { label: string; run: () => void };
}) {
  const theme = useTheme();
  /** The exercise just added, whose name takes the focus. */
  const [added, setAdded] = useState<string>();
  const change = (id: string, part: Partial<ExerciseDraft>) =>
    onChange(exercises.map((e) => (e.id === id ? { ...e, ...part } : e)));
  const suggestions = exerciseSuggestions(exercises, histories);
  return (
    <View style={styles.section}>
      <Heading size="small">Exercises</Heading>
      {exercises.map((exercise) => {
        const { id, name, sets } = exercise;
        const suggested = suggestions.for(name);
        return (
          <View
            key={id}
            style={[styles.exercise, { backgroundColor: theme.control }]}
          >
            <View style={styles.exerciseHead}>
              <Field
                accessibilityLabel="Exercise"
                placeholder="Exercise"
                autoCorrect={false}
                autoFocus={id === added}
                maxLength={60}
                value={name}
                onChangeText={(name) => change(id, { name })}
                style={styles.exerciseName}
              />
              <IconButton
                label={`Remove ${name || "exercise"}`}
                icon={TrashIcon}
                size={17}
                color={theme.muted}
                onPress={() => onChange(exercises.filter((e) => e.id !== id))}
              />
            </View>
            {suggested.length > 0 && (
              <View style={styles.chips}>
                {suggested.map((other) => (
                  <Pressable
                    key={other}
                    accessibilityRole="button"
                    hitSlop={{ top: 3, bottom: 3 }}
                    onPress={() =>
                      change(id, suggestions.pick(exercise, other))
                    }
                    style={({ pressed }) => [
                      styles.suggestion,
                      {
                        backgroundColor: pressed
                          ? theme.pressed
                          : theme.popover,
                      },
                    ]}
                  >
                    <Text size="mini" weight="medium">
                      {other}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            <Sets
              sets={sets}
              onChange={(sets) => change(id, { sets })}
              onProblem={onProblem}
            />
          </View>
        );
      })}
      <View style={styles.chips}>
        <Button
          size="small"
          variant="secondary"
          icon={PlusIcon}
          label="Add exercise"
          disabled={exercises.length >= maxExercises}
          onPress={() => {
            const exercise = blankExercise();
            setAdded(exercise.id);
            onChange([...exercises, exercise]);
          }}
        />
        {!exercises.length && lastTime && (
          <Button
            size="small"
            variant="plain"
            icon={HistoryIcon}
            label={lastTime.label}
            onPress={lastTime.run}
          />
        )}
      </View>
    </View>
  );
}

function Sets({
  sets,
  onChange,
  onProblem,
}: {
  sets: SetDraft[];
  onChange: (sets: SetDraft[]) => void;
  onProblem: Report;
}) {
  const theme = useTheme();
  const update = (id: string, part: Partial<SetDraft>) =>
    onChange(sets.map((s) => (s.id === id ? { ...s, ...part } : s)));
  const field = [styles.setField, { backgroundColor: theme.popover }];
  return (
    <>
      <View style={styles.sets}>
        {sets.map((set, i) => (
          <View key={set.id} style={styles.set}>
            <Text
              size="mini"
              tone="muted"
              align="center"
              style={styles.setNumber}
            >
              {i + 1}
            </Text>
            <View style={field}>
              <FigureInput
                label={`Set ${i + 1} weight`}
                placeholder="–"
                max={maxWeight}
                value={set.weight}
                onProblem={(problem) => onProblem(set.id + "weight", problem)}
                onChange={(weight) =>
                  update(set.id, {
                    weight: weight === undefined ? weight : roundAmount(weight),
                  })
                }
                style={styles.setFigure}
              />
              <Text size="micro" tone="muted" style={styles.setUnit}>
                kg
              </Text>
            </View>
            <View style={field}>
              <FigureInput
                label={`Set ${i + 1} repetitions`}
                min={1}
                max={maxReps}
                value={set.reps}
                onProblem={(problem) => onProblem(set.id + "reps", problem)}
                onChange={(reps) =>
                  update(set.id, {
                    reps: reps === undefined ? reps : Math.round(reps),
                  })
                }
                style={styles.setFigure}
              />
              <Text size="micro" tone="muted" style={styles.setUnit}>
                reps
              </Text>
            </View>
            <IconButton
              label={`Remove set ${i + 1}`}
              icon={CloseIcon}
              size={16}
              color={theme.muted}
              disabled={sets.length === 1}
              onPress={() => onChange(sets.filter((s) => s !== set))}
            />
          </View>
        ))}
      </View>
      <View style={styles.start}>
        <Button
          size="small"
          variant="plain"
          icon={PlusIcon}
          label="Add set"
          disabled={sets.length >= maxSets}
          onPress={() => onChange(withNextSet(sets))}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  start: { alignItems: "flex-start" },
  section: { gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  sport: {
    height: 74,
    gap: 6,
    paddingHorizontal: 4,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { flexDirection: "row", alignItems: "center", gap: 8 },
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  unit: { flexDirection: "row", alignItems: "center", gap: 8 },
  exercise: { gap: 8, padding: 12, borderRadius: 18 },
  exerciseHead: { flexDirection: "row", alignItems: "center" },
  exerciseName: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: 4,
    paddingVertical: 4,
    backgroundColor: "transparent",
    fontFamily: fonts.semibold,
  },
  suggestion: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    justifyContent: "center",
  },
  sets: { gap: 6 },
  set: { flexDirection: "row", alignItems: "center", gap: 6 },
  setNumber: { width: 20 },
  setField: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    height: 40,
    borderRadius: 12,
  },
  // The whole box is the input, with its unit drawn over the end.
  setFigure: {
    flex: 1,
    minWidth: 0,
    paddingRight: 40,
    backgroundColor: "transparent",
    fontFamily: fonts.semibold,
  },
  setUnit: {
    position: "absolute",
    right: 10,
    width: 26,
    pointerEvents: "none",
  },
});
