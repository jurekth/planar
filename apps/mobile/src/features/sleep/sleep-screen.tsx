import {
  dayDate,
  daysThrough,
  formatDay,
  offsetDay,
  shortDate,
} from "@newfront/data/days";
import { inBed, stagesOf } from "@newfront/data/night";
import { sleepFigure, sleepMeasures } from "@newfront/data/sleep-measures";
import { duration, isNight, scoreLevel, type Night } from "@newfront/domain";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Segmented } from "../../components/controls";
import { Arc, Gauge, KpiCard, ScoreParts } from "../../components/figures";
import { Columns, Panel } from "../../components/panel";
import { DayHead, PeriodPicker } from "../../components/pickers";
import { Text } from "../../components/text";
import { TrendChart } from "../../components/trend-chart";
import { useDay } from "../../lib/navigation";
import { useTheme } from "../../lib/theme";
import { HealthEmpty } from "../health/health-setup";
import { SleepArt } from "../../components/illustrations";
import { NightPanel, StageBar } from "../health/night";
import { Readings } from "../health/readings";
import { Schedule } from "./schedule";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });

export function SleepScreen() {
  return (
    <Readings
      empty={
        <HealthEmpty
          art={<SleepArt />}
          title="No nights yet"
          description="Google Health brings in your last 90 nights, with stages, bedtimes and a sleep score."
        />
      }
    >
      {(readings) => <Nights readings={readings.filter(isNight)} />}
    </Readings>
  );
}

function Nights({ readings }: { readings: Night[] }) {
  const [through, setThrough] = useDay();
  const [period, setPeriod] = useState(14);
  const [picked, setPicked] = useState<string>();
  const [view, setView] = useState<"schedule" | "stages">("schedule");
  // Sources differ in what they measure, so the rest is left out.
  const cards = sleepMeasures.filter((m) =>
    readings.some((r) => m.of(r) !== null),
  );
  const [selected, setSelected] = useState(sleepMeasures[0]!);
  const byDay = new Map(readings.map((reading) => [reading.day, reading]));
  const days = daysThrough(through, period);
  const within = (list: string[]) =>
    list.flatMap((day) => byDay.get(day) ?? []);
  const recorded = within(days);
  const previous = within(daysThrough(offsetDay(through, -period), period));
  // A night picked earlier may be outside the dates now shown.
  const night = recorded.find((r) => r.day === picked) ?? recorded.at(-1);
  return (
    <>
      <DayHead
        day={night?.day ?? through}
        through={night?.day === picked ? picked : through}
        onChange={(day) => {
          setThrough(day);
          setPicked(undefined);
        }}
      />
      <PeriodPicker periods={[7, 14, 30]} value={period} onChange={setPeriod} />
      {!night ? (
        <Panel style={styles.none}>
          <Text tone="muted">No nights in these {period} days.</Text>
        </Panel>
      ) : (
        <>
          <Score reading={night} />
          <NightPanel reading={night} />
          <Columns count={2}>
            {cards.map((m) => (
              <KpiCard
                key={m.label}
                series={m.series}
                icon={m.icon}
                label={m.label}
                {...sleepFigure(m, recorded, previous)}
                selected={m === selected}
                onSelect={() => setSelected(m)}
              />
            ))}
          </Columns>
          <TrendChart
            label={selected.measure}
            series={selected.series}
            format={selected.format}
            span={`${period}d`}
            bars={selected.bars}
            selected={picked}
            onSelect={setPicked}
            points={recorded.flatMap((r) => {
              const value = selected.of(r);
              return value === null ? [] : [{ day: r.day, value }];
            })}
          />
          <Panel title="Nights">
            <Segmented
              label="Nights view"
              value={view}
              onChange={setView}
              options={[
                { value: "schedule", label: "Schedule" },
                { value: "stages", label: "Stages" },
              ]}
            />
            {view === "schedule" ? (
              <Schedule
                days={days}
                nights={recorded}
                selected={night}
                onSelect={setPicked}
              />
            ) : (
              <Stages
                days={days}
                byDay={byDay}
                longest={Math.max(480, ...readings.map(inBed))}
                selected={night.day}
                onSelect={setPicked}
              />
            )}
          </Panel>
        </>
      )}
    </>
  );
}

/** One night's score with where the points came from. */
function Score({ reading: { sleep } }: { reading: Night }) {
  if (!sleep) return null;
  return (
    <Panel title="Sleep score">
      <View style={styles.score}>
        <Gauge
          size={120}
          arcs={
            <Arc
              series="sleepScore"
              radius={91}
              width={15}
              length={sleep.total / 100}
            />
          }
        >
          <Text size="headline" weight="semibold">
            {sleep.total}
          </Text>
          <Text size="mini" tone="muted">
            {scoreLevel(sleep.total)}
          </Text>
        </Gauge>
        <View style={styles.fill}>
          <ScoreParts score={sleep} series="sleepScore" />
        </View>
      </View>
    </Panel>
  );
}

/** Each night's stages by length, latest first. */
function Stages({
  days,
  byDay,
  longest,
  selected,
  onSelect,
}: {
  days: string[];
  byDay: Map<string, Night>;
  /** Minutes in bed that take the whole width. */
  longest: number;
  selected: string;
  onSelect: (day: string) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.rows}>
      <View
        importantForAccessibility="no-hide-descendants"
        style={[styles.row, styles.names]}
      >
        <Text size="micro" tone="muted" style={styles.day}>
          Night
        </Text>
        <Text size="micro" tone="muted" style={styles.fill}>
          Time in bed
        </Text>
        <Text size="micro" tone="muted" align="right" style={styles.asleep}>
          Asleep
        </Text>
        <Text size="micro" tone="muted" align="right" style={styles.points}>
          Score
        </Text>
      </View>
      {days.toReversed().map((day) => {
        const reading = byDay.get(day);
        const chosen = day === selected;
        const date = dayDate(day);
        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityLabel={[
              formatDay(day),
              ...(reading
                ? [
                    `${duration(reading.sleepMinutes)} asleep`,
                    ...(reading.sleep ? [`score ${reading.sleep.total}`] : []),
                    ...stagesOf(reading).map(
                      (s) => `${s.label} ${duration(s.minutes)}`,
                    ),
                  ]
                : ["Not recorded"]),
            ].join(", ")}
            accessibilityState={{ selected: chosen, disabled: !reading }}
            disabled={!reading}
            onPress={() => onSelect(day)}
            style={({ pressed }) => [
              styles.row,
              (chosen || pressed) && { backgroundColor: theme.control },
            ]}
          >
            <Text
              size="mini"
              weight={chosen ? "semibold" : "normal"}
              numberOfLines={1}
              style={styles.day}
            >
              <Text size="mini" tone="muted">
                {weekday.format(date)}{" "}
              </Text>
              {shortDate.format(date)}
            </Text>
            <View style={styles.fill}>
              {reading && (
                <View style={{ width: `${(inBed(reading) / longest) * 100}%` }}>
                  <StageBar reading={reading} height={18} />
                </View>
              )}
            </View>
            <Text size="mini" align="right" style={styles.asleep}>
              {reading ? duration(reading.sleepMinutes) : "—"}
            </Text>
            <Text size="mini" align="right" style={styles.points}>
              {reading?.sleep?.total ?? "—"}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  none: { flexGrow: 0 },
  score: { flexDirection: "row", alignItems: "center", gap: 20 },
  /** A chosen row's fill reaches past the text, which stays on the panel's edge. */
  rows: { marginHorizontal: -10, marginBottom: -6 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  names: { minHeight: 28 },
  day: { width: 82 },
  asleep: { width: 54 },
  points: { width: 34 },
});
