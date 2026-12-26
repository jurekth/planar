import { useState } from "react";
import { isNight, type ScoredReading } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { daysThrough, formatDay } from "@newfront/data/days";
import {
  healthFigure,
  scoreOf,
  useHealthMeasures,
} from "@newfront/data/health-measures";
import type { Series } from "@newfront/data/vitals";
import { useProfile } from "@newfront/data/profile";
import { useDay } from "@/features/day/use-day";
import { BiologicalAgeCard } from "./biological-age";
import { BodyPanel } from "./body";
import { HeartPanel } from "./heart-day";
import { NightPanel } from "./night";
import { ScoreRings } from "./score-rings";
import { TrendChart } from "./trend-chart";
import { UnusualDays } from "./unusual-days";
import { DayHead, HealthScreen, PeriodPicker, WellnessPage } from "./shared";
import { HealthEmpty } from "./health-setup";
import { HealthArt } from "@/components/illustrations";
import { KpiCard, ScoreParts } from "./vitals";

export function HealthPage() {
  return (
    <HealthScreen
      title="Health"
      empty={
        <>
          <HealthEmpty
            art={<HealthArt />}
            title="No health data yet"
            description="Google Health brings in your last 90 days of activity, sleep and heart rate."
          />
          <WellnessPage title="Body">
            <BodyPanel />
          </WellnessPage>
        </>
      }
    >
      {(readings) => <HealthHistory readings={readings} />}
    </HealthScreen>
  );
}

function HealthHistory({ readings }: { readings: ScoredReading[] }) {
  const [through, setThrough] = useDay();
  const [period, setPeriod] = useState(14);
  const ageMethod = useProfile().data?.ageMethod;
  const { cards, all, canPin, isPinned, togglePin } =
    useHealthMeasures(readings);
  const [chosen, setSelected] = useState<Series>("recovery");
  const [picked, pick] = useState<string>();
  const byDay = new Map(readings.map((reading) => [reading.day, reading]));
  const days = daysThrough(through, period);
  const recorded = days.flatMap((day) => byDay.get(day) ?? []);
  const latest = recorded.at(-1);
  // Every stored reading has a value, so there is always a first row.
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
      >
        <PeriodPicker
          periods={[7, 14, 30, 90]}
          value={period}
          onChange={(n) => {
            setPeriod(n);
            pick(undefined);
          }}
        />
      </DayHead>
      {!latest ? (
        <p className="panel tracker-empty">
          No readings in these {period} days.
        </p>
      ) : (
        <>
          <div className="hero">
            <ScoreRings
              readings={recorded}
              today={latest.day}
              selected={selected}
              onSelect={setSelected}
            />
            {isNight(latest) && <NightPanel reading={latest} linked />}
          </div>
          <div className="kpis">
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
          </div>
          <TrendChart
            label={measure.label}
            series={measure.key}
            format={measure.format}
            span={`${period}d`}
            bars={measure.bars}
            selected={picked}
            onSelect={pick}
            actions={
              canPin(measure) && (
                <Button
                  variant="ghost"
                  size="xs"
                  aria-label={(pinned ? "Unpin " : "Pin ") + measure.label}
                  onClick={() => togglePin(measure)}
                >
                  {pinned ? "Unpin" : "Pin"}
                </Button>
              )
            }
            points={recorded.flatMap((r) => {
              const value = measure.of(r);
              return value === null ? [] : [{ day: r.day, value }];
            })}
          >
            {score && (
              <>
                <h3 className="card-label">{formatDay(shown.day)}</h3>
                <ScoreParts score={score} series={measure.key} />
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
    </>
  );
}
