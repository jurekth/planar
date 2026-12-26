import {
  duration,
  sports,
  weekStart,
  type Sport,
  type WorkoutContent,
} from "@newfront/domain";
import { weekTitle } from "@newfront/data/days";
import { useHealth } from "@newfront/data/health";
import { useRecordEditor, useRecordsOf } from "@newfront/data/records";
import { sportLooks } from "@newfront/data/sports";
import {
  exerciseTrend,
  trainingWeek,
  workoutDetails,
} from "@newfront/data/training";
import type { Series } from "@newfront/data/vitals";
import {
  effortNames,
  headline,
  newBest,
  setText,
  type ExerciseHistory,
  type Workout,
} from "@newfront/data/workouts";
import { PlusIcon, TrophyIcon } from "@newfront/ui/components/icons";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Button, Chip, IconButton, Segmented } from "../../components/controls";
import { KpiCard, soft } from "../../components/figures";
import { Icon } from "../../components/icon";
import { Columns, Panel } from "../../components/panel";
import { DateSteps, DateTitle } from "../../components/pickers";
import { Empty, gutter, PageHead } from "../../components/screen";
import { Confirm } from "../../components/sheet";
import { Heading, Text } from "../../components/text";
import { TrendChart } from "../../components/trend-chart";
import { useDay } from "../../lib/navigation";
import { useTheme } from "../../lib/theme";
import { useToday } from "../../lib/today";
import {
  GoogleHealthButton,
  GoogleHealthNote,
  useGoogleHealth,
} from "../connections/google-health";
import { RecordScreen } from "./record-screen";
import { TrainingDays } from "./training-days";
import { WeekChart } from "./week-chart";
import { WorkoutEditor } from "./workout-editor";
import { WorkoutsArt } from "./workouts-art";

export function WorkoutsScreen() {
  const today = useToday();
  const [day, setDay] = useDay();
  const { data: workouts } = useRecordsOf("workout");
  const { open, editing, deleting } = useRecordEditor<WorkoutContent>();
  /** The day a new workout starts on. */
  const [newDay, setNewDay] = useState(day);
  function log(on: string) {
    setNewDay(on);
    open(null);
  }
  return (
    <>
      <RecordScreen
        label="your workouts"
        kind="workout"
        art={<WorkoutsArt />}
        empty={<NoWorkouts onLog={() => log(today)} />}
      >
        {(workouts) => (
          <Training
            day={day}
            today={today}
            onDay={setDay}
            workouts={workouts}
            onOpen={open}
            onLog={log}
          />
        )}
      </RecordScreen>
      {editing && workouts && (
        <WorkoutEditor
          {...editing.props}
          workout={editing.record}
          workouts={workouts}
          day={newDay}
          onSave={editing.save}
        />
      )}
      {deleting && <Confirm danger {...deleting} />}
    </>
  );
}

function NoWorkouts({ onLog }: { onLog: () => void }) {
  const google = useGoogleHealth();
  const connected = useHealth().data?.connection?.provider === "google";
  return (
    <Empty title="No workouts yet">
      <GoogleHealthNote google={google} align="center">
        Log one to see your training week, trends and personal bests.
      </GoogleHealthNote>
      <View style={styles.actions}>
        <Button label="Log workout" onPress={onLog} />
        {google.available && !connected && (
          <GoogleHealthButton google={google} variant="secondary" />
        )}
      </View>
    </Empty>
  );
}

function Training({
  day,
  today,
  onDay,
  workouts: all,
  onOpen,
  onLog,
}: {
  day: string;
  today: string;
  onDay: (day: string) => void;
  workouts: Workout[];
  onOpen: (workout: Workout) => void;
  onLog: (day: string) => void;
}) {
  const start = weekStart(day);
  const [chosen, setSport] = useState<Sport | null>(null);
  const [view, setView] = useState<"week" | "trends">("week");
  const { options, sport, series, workouts, current, week, ...training } =
    trainingWeek({ all, start, today, chosen });
  const step = (by: 1 | -1) => onDay(training.step(by));
  const hasTrends = !!training.trends || training.exercises.length > 0;
  return (
    <>
      <PageHead
        title={
          <DateTitle size="title" max={today} value={day} onPick={onDay}>
            {weekTitle(start, today)}
          </DateTitle>
        }
      >
        <DateSteps
          unit="week"
          atToday={current}
          atEnd={current}
          onToday={() => onDay(today)}
          onStep={step}
        />
        <IconButton
          filled
          label="Log workout"
          icon={PlusIcon}
          onPress={() => onLog(training.logDay)}
        />
      </PageHead>
      {options.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel="Sport"
          style={styles.sports}
          contentContainerStyle={styles.sportList}
        >
          <Chip
            label="All sports"
            selected={!sport}
            onPress={() => setSport(null)}
          />
          {options.map((id) => (
            <Chip
              key={id}
              label={sports[id].label}
              icon={sportLooks[id].icon}
              selected={id === sport}
              onPress={() => setSport(id === sport ? null : id)}
            />
          ))}
        </ScrollView>
      )}
      {hasTrends && (
        <Segmented
          label="Workouts view"
          value={view}
          onChange={setView}
          options={[
            { value: "week", label: "Week" },
            { value: "trends", label: "Trends" },
          ]}
        />
      )}
      {hasTrends && view === "trends" ? (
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
      ) : (
        <>
          <WeekChart
            start={start}
            today={today}
            workouts={week}
            before={training.before}
            onOpen={onOpen}
            onLog={onLog}
          />
          <TrainingDays
            start={start}
            today={today}
            workouts={workouts}
            series={series}
            onDay={onDay}
            onStep={step}
          />
          <Panel title="Workouts">
            {week.length ? (
              <View style={styles.list}>
                {week.map((workout) => (
                  <WorkoutRow
                    key={workout.id}
                    workout={workout}
                    best={newBest(workout, all)}
                    onOpen={() => onOpen(workout)}
                  />
                ))}
              </View>
            ) : (
              <Text tone="muted">{training.empty}</Text>
            )}
          </Panel>
        </>
      )}
    </>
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
  const theme = useTheme();
  const { content } = workout;
  const { icon, series } = sportLooks[content.sport];
  const color = theme.series[series];
  const figure = headline(content);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: theme.pressed },
      ]}
    >
      <View style={[styles.mark, { backgroundColor: soft(color) }]}>
        <Icon of={icon} size={20} color={color} />
      </View>
      <View style={styles.fill}>
        <Text weight="medium" numberOfLines={1}>
          {content.name}
        </Text>
        {best && (
          <View
            style={[styles.best, { backgroundColor: soft(theme.hues.yellow) }]}
          >
            <Icon of={TrophyIcon} size={13} color={theme.hues.yellow} />
            <Text size="micro" numberOfLines={1} style={styles.shrink}>
              {best}
            </Text>
          </View>
        )}
        <Text size="mini" tone="muted" numberOfLines={2}>
          {[figure?.value, figure?.note, workoutDetails(workout)]
            .filter(Boolean)
            .join(" · ")}
        </Text>
      </View>
      <View style={styles.time}>
        <Text weight="semibold">{duration(content.minutes)}</Text>
        {content.effort !== null && (
          <Text size="mini" tone="muted">
            {effortNames[content.effort - 1]}
          </Text>
        )}
      </View>
    </Pressable>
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
      <View style={styles.section}>
        <Heading>Weekly averages</Heading>
        <Text size="mini" tone="muted">
          {span}
        </Text>
      </View>
      <Columns count={2}>
        {cards.map(({ id, trend: _, ...card }) => (
          <KpiCard
            key={id}
            {...card}
            series={series}
            selected={id === shown.id}
            onSelect={() => setSelected(id)}
          />
        ))}
      </Columns>
      <TrendChart
        {...shown.trend}
        series={series}
        selected={picked}
        onSelect={setPicked}
      />
    </>
  );
}

/** How many exercises are listed before the rest is asked for. */
const few = 6;
/** Each exercise's heaviest set, and how it moved. */
function Exercises({ histories }: { histories: ExerciseHistory[] }) {
  const theme = useTheme();
  const [chosen, setChosen] = useState<string>();
  const [picked, setPicked] = useState<string>();
  const [all, setAll] = useState(false);
  const shown = histories.find(({ key }) => key === chosen) ?? histories[0];
  if (!shown) return null;
  return (
    <>
      <View style={styles.section}>
        <Heading>Exercises</Heading>
      </View>
      <Panel>
        <View style={styles.list}>
          {(all ? histories : histories.slice(0, few)).map((history) => {
            const selected = history === shown;
            return (
              <Pressable
                key={history.key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  setChosen(history.key);
                  setPicked(undefined);
                }}
                style={({ pressed }) => [
                  styles.exercise,
                  (pressed || selected) && {
                    backgroundColor: pressed ? theme.pressed : theme.control,
                  },
                ]}
              >
                <Text weight="medium" numberOfLines={1} style={styles.fill}>
                  {history.name}
                </Text>
                <Text tone="muted">{setText(history.days.at(-1)!.top)}</Text>
              </Pressable>
            );
          })}
        </View>
        {histories.length > few && (
          <Button
            size="small"
            variant="plain"
            label={all ? "Show fewer" : `Show all ${histories.length}`}
            onPress={() => setAll(!all)}
          />
        )}
      </Panel>
      <TrendChart
        {...exerciseTrend(shown)}
        selected={picked}
        onSelect={setPicked}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  actions: { gap: 8, marginTop: 12 },
  // Runs to the edges of the screen, so chips scroll out of view there.
  sports: { flexGrow: 0, marginHorizontal: -gutter },
  sportList: { gap: 8, paddingHorizontal: gutter, paddingVertical: 4 },
  // The pressed fill reaches past the text, which stays on the panel's edge.
  list: { marginHorizontal: -10, marginVertical: -4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 16,
  },
  mark: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  best: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginVertical: 2,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  time: { alignItems: "flex-end" },
  section: { gap: 2, marginTop: 12 },
  exercise: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 14,
  },
});
