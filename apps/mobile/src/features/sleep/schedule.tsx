import { dayDate, formatDay } from "@newfront/data/days";
import {
  hours,
  nightClock,
  stageSeries,
  timeline,
  wakeUp,
} from "@newfront/data/night";
import { bedtime, type Night } from "@newfront/domain";
import { memo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Scrub } from "../../components/scrub";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "narrow" });
/** More days than this leave no room for a date under each. */
const roomyDays = 14;

/**
 * When each night began and ended and the stages between, on one clock. Touching it
 * picks the night and tells about the phase under the finger.
 */
export function Schedule({
  days,
  nights,
  selected,
  onSelect,
}: {
  days: string[];
  /** Those of the days that were recorded, of which there is at least one. */
  nights: Night[];
  selected: Night;
  onSelect: (day: string) => void;
}) {
  const theme = useTheme();
  /** The night and time under the finger. */
  const [touched, setTouched] = useState<{ day: string; minute: number }>();
  const { from, length, at, marks } = nightClock(nights);
  const phase =
    touched?.day === selected.day
      ? timeline(selected).find(
          ({ from, minutes }) =>
            touched.minute >= from && touched.minute < from + minutes,
        )
      : undefined;
  const column = 100 / days.length;
  const chosen = days.indexOf(selected.day);
  const dated = (i: number) =>
    days.length <= roomyDays ||
    i === chosen ||
    ((days.length - 1 - i) % 5 === 0 && Math.abs(i - chosen) > 2);
  return (
    <>
      <View style={styles.chart}>
        <View
          importantForAccessibility="no-hide-descendants"
          style={styles.clock}
        >
          {marks.map(({ minutes, label }) => (
            <Text
              key={minutes}
              size="micro"
              tone="muted"
              style={[styles.hour, { top: `${at(minutes)}%` }]}
            >
              {label}
            </Text>
          ))}
        </View>
        <Scrub
          label="Bedtime to wake-up by night"
          reading={`${formatDay(selected.day)}, ${hours(selected)}`}
          onStep={(by) => {
            const next = nights[nights.indexOf(selected) + by];
            if (next) onSelect(next.day);
          }}
          onScrub={({ x, y }) => {
            const over = x * days.length - 0.5;
            const gaps = nights.map((r) =>
              Math.abs(days.indexOf(r.day) - over),
            );
            const { day } = nights[gaps.indexOf(Math.min(...gaps))]!;
            onSelect(day);
            setTouched({ day, minute: from + y * length });
          }}
          style={styles.plot}
        >
          {marks.map(({ minutes }) => (
            <View
              key={minutes}
              style={[
                styles.line,
                { top: `${at(minutes)}%`, backgroundColor: theme.border },
              ]}
            />
          ))}
          {nights.map((reading) => {
            const top = at(bedtime(reading));
            return (
              <View
                key={reading.day}
                style={[
                  styles.column,
                  {
                    left: `${days.indexOf(reading.day) * column}%`,
                    width: `${column}%`,
                    top: `${top}%`,
                    height: `${at(wakeUp(reading)) - top}%`,
                    opacity: reading === selected ? 1 : 0.5,
                  },
                ]}
              >
                <Phases reading={reading} />
              </View>
            );
          })}
        </Scrub>
      </View>
      <View
        importantForAccessibility="no-hide-descendants"
        style={styles.dates}
      >
        {days.map(
          (day, i) =>
            dated(i) && (
              <View
                key={day}
                style={[styles.date, { left: `${(i + 0.5) * column}%` }]}
              >
                <Text
                  size="micro"
                  tone={i === chosen ? "foreground" : "muted"}
                  weight={i === chosen ? "semibold" : "normal"}
                  align="center"
                >
                  {weekday.format(dayDate(day)) + "\n" + dayDate(day).getDate()}
                </Text>
              </View>
            ),
        )}
      </View>
      {phase && (
        <View accessibilityLiveRegion="polite" style={styles.phase}>
          <View
            style={[
              styles.mark,
              { backgroundColor: theme.series[stageSeries[phase.stage]] },
            ]}
          />
          <View style={styles.fill}>
            {phase.lines.map((line, i) => (
              <Text
                key={line}
                size={i ? "mini" : "small"}
                weight={i ? "normal" : "medium"}
                tone={i ? "muted" : "foreground"}
              >
                {line}
              </Text>
            ))}
          </View>
        </View>
      )}
    </>
  );
}

/** One night from top to bottom. It stays as it is while another is picked. */
const Phases = memo(function Phases({ reading }: { reading: Night }) {
  const theme = useTheme();
  return (
    <View style={styles.night}>
      {timeline(reading).map(({ stage, from, minutes }) => (
        <View
          key={from}
          style={[
            styles.part,
            {
              flexGrow: minutes,
              backgroundColor: theme.series[stageSeries[stage]],
            },
          ]}
        />
      ))}
    </View>
  );
});

const clockWidth = 46;
const styles = StyleSheet.create({
  fill: { flex: 1 },
  chart: { flexDirection: "row", height: 300, marginVertical: 8 },
  clock: { width: clockWidth },
  hour: { position: "absolute", left: 0, marginTop: -8 },
  plot: { flex: 1 },
  line: { position: "absolute", left: 0, right: 0, height: 1 },
  column: { position: "absolute", alignItems: "center" },
  night: {
    flex: 1,
    width: "70%",
    maxWidth: 24,
    gap: 1,
    borderRadius: 6,
    overflow: "hidden",
  },
  part: { flexBasis: 0 },
  dates: { height: 32, marginLeft: clockWidth },
  date: { position: "absolute", width: 28, marginLeft: -14 },
  phase: { flexDirection: "row", gap: 10 },
  mark: { width: 4, borderRadius: 2 },
});
