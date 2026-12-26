import { dayDate } from "@newfront/data/days";
import { calendarWeeks, trainingCalendar } from "@newfront/data/training";
import type { Series } from "@newfront/data/vitals";
import { dayLevel, type Workout } from "@newfront/data/workouts";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Panel } from "../../components/panel";
import { Scrub } from "../../components/scrub";
import { Text } from "../../components/text";
import { faded, strengths, useTheme } from "../../lib/theme";

const month = new Intl.DateTimeFormat("en-US", { month: "short" });
const row = 18;
/** The month's name above its first week. */
const names = 20;

/**
 * Half a year of days, shaded by time. A tap opens the week under it. Drawing a finger
 * across names each day and opens the last one.
 */
export function TrainingDays({
  start,
  today,
  workouts,
  series,
  onDay,
  onStep,
}: {
  start: string;
  today: string;
  workouts: Workout[];
  series: Series;
  onDay: (day: string) => void;
  onStep: (by: 1 | -1) => void;
}) {
  const theme = useTheme();
  const color = theme.series[series];
  const { weeks, active, streak, minutesOn, label } = trainingCalendar(
    start,
    today,
    workouts,
  );
  const [pointed, setPointed] = useState<string>();
  const shown = weeks.find(({ days, start: week }) =>
    pointed ? days.includes(pointed) : week === start,
  );
  return (
    <Panel
      title="Active days"
      aside={
        streak > 1 && (
          <Text size="mini" tone="muted">{`${streak} weeks in a row`}</Text>
        )
      }
    >
      <View>
        <Text size="hero" weight="semibold">
          {active}
        </Text>
        <Text size="mini" tone="muted" numberOfLines={1}>
          {pointed ? label(pointed) : `in ${calendarWeeks} weeks`}
        </Text>
      </View>
      <Scrub
        label="Active days by week"
        reading={(shown?.days ?? [])
          .filter((day) => day <= today)
          .map(label)
          .join(", ")}
        onStep={onStep}
        onScrub={({ x, y }, dragged) => {
          const { days } =
            weeks[Math.min(weeks.length - 1, Math.floor(x * weeks.length))]!;
          const across = (y * (names + 7 * row) - names) / row;
          const day = days[Math.max(0, Math.min(6, Math.floor(across)))]!;
          const past = day > today ? today : day;
          if (dragged) setPointed(past);
          else onDay(past);
        }}
        onEnd={() => {
          if (pointed) onDay(pointed);
          setPointed(undefined);
        }}
        style={styles.plot}
      >
        <View style={styles.weeks}>
          {weeks.map((week) => (
            <View
              key={week.start}
              style={[
                styles.week,
                week === shown && { backgroundColor: theme.pressed },
              ]}
            >
              {week.days.map((day) => (
                <View
                  key={day}
                  style={[
                    styles.cell,
                    day <= today && {
                      backgroundColor: minutesOn(day)
                        ? faded(color, strengths[dayLevel(minutesOn(day))]!)
                        : theme.control,
                    },
                    day === pointed && {
                      borderWidth: 1.5,
                      borderColor: theme.foreground,
                    },
                  ]}
                />
              ))}
            </View>
          ))}
        </View>
        {weeks.map(
          (week, i) =>
            week.month && (
              <Text
                key={week.start}
                size="micro"
                tone="muted"
                style={[styles.month, { left: `${(i / weeks.length) * 100}%` }]}
              >
                {month.format(dayDate(week.start))}
              </Text>
            ),
        )}
      </Scrub>
    </Panel>
  );
}

const styles = StyleSheet.create({
  plot: { height: names + 7 * row },
  month: { position: "absolute", top: 0 },
  weeks: { flexDirection: "row", marginTop: names },
  week: { flex: 1, borderRadius: 4 },
  cell: { height: row - 2, margin: 1, borderRadius: 3 },
});
