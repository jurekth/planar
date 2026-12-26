import { daysThrough, formatDay } from "@newfront/data/days";
import {
  healthFigure,
  scoreOf,
  useHealthMeasures,
} from "@newfront/data/health-measures";
import { useProfile } from "@newfront/data/profile";
import type { Series } from "@newfront/data/vitals";
import type { ScoredReading } from "@newfront/domain";
import { useState } from "react";
import { StyleSheet } from "react-native";
import { Button } from "../../components/controls";
import { DayLinks } from "../../components/day-links";
import { KpiCard, ScoreParts } from "../../components/figures";
import { Columns, Panel } from "../../components/panel";
import { DayHead, PeriodPicker } from "../../components/pickers";
import { Screen } from "../../components/screen";
import { Heading, Text } from "../../components/text";
import { TrendChart } from "../../components/trend-chart";
import { useDay } from "../../lib/navigation";
import { UnusualDays } from "../insights/unusual-days";
import { BiologicalAgeCard } from "./biological-age";
import { BodyPanel } from "./body";
import { HeartPanel } from "./heart-day";
import { HealthEmpty } from "./health-setup";
import { HealthArt } from "../../components/illustrations";
import { Readings } from "./readings";
import { ScoreRings } from "./score-rings";

export function HealthScreen() {
  return (
    <Readings
      empty={
        <Screen>
          <HealthEmpty
            art={<HealthArt />}
            title="No health data yet"
            description="Google Health brings in your last 90 days of activity, sleep and heart rate."
          />
          <BodyPanel />
        </Screen>
      }
    >
      {(readings) => <History readings={readings} />}
    </Readings>
  );
}

function History({ readings }: { readings: ScoredReading[] }) {
  const [through, setThrough] = useDay();
  const [period, setPeriod] = useState(14);
  const ageMethod = useProfile().data?.ageMethod;
  const { cards, all, canPin, isPinned, togglePin } =
    useHealthMeasures(readings);
  const [chosen, setSelected] = useState<Series>("recovery");
  const [picked, pick] = useState<string>();
  const byDay = new Map(readings.map((reading) => [reading.day, reading]));
  const recorded = daysThrough(through, period).flatMap(
    (day) => byDay.get(day) ?? [],
  );
  const latest = recorded.at(-1);
  // Every stored reading has a value, so there is always a first measure.
  const measure = all.find((m) => m.key === chosen) ?? all[0]!;
  const selected = measure.key;
  const pinned = isPinned(measure);
  const scored = recorded.filter((r) => scoreOf(selected, r));
  const shown = scored.find((r) => r.day === picked) ?? scored.at(-1);
  const score = shown && scoreOf(selected, shown);
  return (
    <>
      <DayHead
        day={latest?.day ?? through}
        through={through}
        onChange={(day) => {
          setThrough(day);
          pick(undefined);
        }}
      />
      <PeriodPicker
        periods={[7, 14, 30, 90]}
        value={period}
        onChange={(days) => {
          setPeriod(days);
          pick(undefined);
        }}
      />
      {!latest ? (
        <Panel style={styles.none}>
          <Text tone="muted">No readings in these {period} days.</Text>
        </Panel>
      ) : (
        <>
          <ScoreRings
            readings={recorded}
            today={latest.day}
            selected={selected}
            onSelect={setSelected}
          />
          <Columns count={2}>
            {cards.map((m) => (
              <KpiCard
                key={m.key}
                series={m.key}
                icon={m.icon}
                label={m.label}
                {...healthFigure(m, recorded, latest.day)}
                selected={m === measure}
                onSelect={() => setSelected(m.key)}
              />
            ))}
          </Columns>
          <TrendChart
            label={measure.label}
            series={selected}
            format={measure.format}
            span={`${period}d`}
            bars={measure.bars}
            selected={picked}
            onSelect={pick}
            actions={
              canPin(measure) && (
                <Button
                  size="small"
                  variant="plain"
                  label={pinned ? "Unpin" : "Pin"}
                  accessibilityLabel={
                    (pinned ? "Unpin " : "Pin ") + measure.label
                  }
                  onPress={() => togglePin(measure)}
                />
              )
            }
            points={recorded.flatMap((r) => {
              const value = measure.of(r);
              return value === null ? [] : [{ day: r.day, value }];
            })}
          >
            {score && (
              <>
                <Heading size="small" style={styles.scored}>
                  {formatDay(shown.day)}
                </Heading>
                <ScoreParts score={score} series={selected} />
              </>
            )}
          </TrendChart>
          <HeartPanel day={latest.day} readings={readings} />
          <UnusualDays
            readings={readings}
            measures={all}
            through={through}
            period={period}
            selected={{ series: selected, day: picked }}
            onSelect={(series, day) => {
              setSelected(series);
              pick(day);
            }}
          />
        </>
      )}
      <BodyPanel />
      {latest && ageMethod === "wearable" && <BiologicalAgeCard />}
      {latest && <DayLinks day={latest.day} from="/health" />}
    </>
  );
}

const styles = StyleSheet.create({
  none: { flexGrow: 0 },
  scored: { marginTop: 8 },
});
