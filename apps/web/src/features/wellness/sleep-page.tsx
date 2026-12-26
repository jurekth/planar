import { useState, type CSSProperties } from "react";
import {
  bedtime,
  duration,
  isNight,
  scoreLevel,
  type Night,
} from "@newfront/domain";
import {
  dayDate,
  daysThrough,
  formatDay,
  offsetDay,
  shortDate,
} from "@newfront/data/days";
import {
  hours,
  inBed,
  nightClock,
  stageSeries,
  stagesOf,
  timeline,
  wakeUp,
} from "@newfront/data/night";
import { sleepFigure, sleepMeasures } from "@newfront/data/sleep-measures";
import { useDay } from "@/features/day/use-day";
import { HeatScroll } from "@/features/dashboard/heat-scroll";
import { DayHead, HealthScreen, PeriodPicker, useLatestInView } from "./shared";
import { HealthEmpty } from "./health-setup";
import { NightPanel, StageBar } from "./night";
import { Segmented } from "@newfront/ui/components/segmented";
import { SleepArt } from "@/components/illustrations";
import { TrendChart } from "./trend-chart";
import { Arc, Gauge, KpiCard, ScoreParts } from "./vitals";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });

export function SleepPage() {
  return (
    <HealthScreen
      title="Sleep"
      empty={
        <HealthEmpty
          art={<SleepArt />}
          title="No nights yet"
          description="Google Health brings in your last 90 nights, with stages, bedtimes and a sleep score."
        />
      }
    >
      {(readings) => <Nights readings={readings.filter(isNight)} />}
    </HealthScreen>
  );
}

/** One night: its score with where the points came from, and how it was spent. */
function NightSummary({ reading }: { reading: Night }) {
  const score = reading.sleep;
  return (
    <div className="hero">
      {score && (
        <section className="panel">
          <header className="card-head">
            <h2 className="card-label">Sleep score</h2>
          </header>
          <div className="sleep-score">
            <Gauge
              arcs={
                <Arc
                  series="sleepScore"
                  radius={91}
                  width={15}
                  length={score.total / 100}
                />
              }
            >
              <strong>{score.total}</strong>
              {scoreLevel(score.total)}
            </Gauge>
            <ScoreParts score={score} series="sleepScore" />
          </div>
        </section>
      )}
      <NightPanel reading={reading} />
    </div>
  );
}
/** When each night began and ended and the stages between, or stage totals per night. */
function NightsPanel({
  days,
  byDay,
  recorded,
  selected,
  longest,
  onSelect,
}: {
  days: string[];
  byDay: Map<string, Night>;
  recorded: Night[];
  selected: Night;
  longest: number;
  onSelect: (day: string) => void;
}) {
  const [mode, setMode] = useState<"schedule" | "stages">("schedule");
  const scroller = useLatestInView(days.at(-1)!, days.length);
  const { at: down, marks } = nightClock(recorded);
  const at = (minutes: number) => down(minutes) + "%";
  return (
    <section className="panel">
      <header className="card-head">
        <h2 className="card-label">Nights</h2>
        <Segmented
          aria-label="Nights view"
          value={mode}
          onValueChange={(next) => setMode(next as "schedule" | "stages")}
          options={[
            { value: "schedule", label: "Schedule" },
            { value: "stages", label: "Stages" },
          ]}
        />
      </header>
      {mode === "schedule" ? (
        <HeatScroll
          ref={scroller}
          onSelect={(cell) => {
            if (cell.dataset.day) onSelect(cell.dataset.day);
          }}
        >
          <table
            className="schedule"
            onPointerDown={(e) => {
              const cell = (e.target as Element).closest<HTMLElement>(
                "[data-day]",
              );
              if (!cell?.dataset.day || e.button !== 0) return;
              cell.setPointerCapture(e.pointerId);
              onSelect(cell.dataset.day);
            }}
            onPointerMove={(e) => {
              const cell = e.target as HTMLElement;
              if (!cell.hasPointerCapture(e.pointerId)) return;
              const target = document
                .elementFromPoint(e.clientX, e.clientY)
                ?.closest<HTMLElement>("[data-day]");
              if (target?.dataset.day && e.currentTarget.contains(target))
                onSelect(target.dataset.day);
            }}
            style={{ "--days": days.length } as CSSProperties}
            aria-label="Bedtime to wake-up by night"
          >
            <tbody>
              <tr>
                <th aria-hidden="true">
                  {marks.map(({ minutes, label }) => (
                    <span key={minutes} style={{ top: at(minutes) }}>
                      {label}
                    </span>
                  ))}
                </th>
                {days.map((day) => {
                  const reading = byDay.get(day);
                  return (
                    <td key={day}>
                      {marks.map(({ minutes }) => (
                        <hr
                          key={minutes}
                          aria-hidden="true"
                          style={{ top: at(minutes) }}
                        />
                      ))}
                      <button
                        className="heat-cell"
                        onFocus={(e) => {
                          if (
                            reading &&
                            e.currentTarget.matches(":focus-visible")
                          )
                            onSelect(day);
                        }}
                        data-day={reading && day}
                        aria-pressed={day === selected.day}
                        tabIndex={day === selected.day ? 0 : -1}
                        aria-label={`${formatDay(day)} · ${reading ? hours(reading) : "Not recorded"}`}
                      >
                        {reading && (
                          <i
                            style={{
                              top: at(bedtime(reading)),
                              bottom: `calc(100% - ${at(wakeUp(reading))})`,
                            }}
                          >
                            {timeline(reading).map((phase) => (
                              <b
                                key={phase.from}
                                data-series={stageSeries[phase.stage]}
                                data-tip={phase.lines.join("\n")}
                                style={{ flexGrow: phase.minutes }}
                              />
                            ))}
                          </i>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th />
                {days.map((day) => (
                  <th key={day} data-current={day === selected.day}>
                    <small>{weekday.format(dayDate(day)).slice(0, 1)}</small>
                    {dayDate(day).getDate()}
                  </th>
                ))}
              </tr>
            </tfoot>
          </table>
        </HeatScroll>
      ) : (
        <HeatScroll
          onSelect={(cell) => {
            if (cell.dataset.day) onSelect(cell.dataset.day);
          }}
        >
          <table
            className="dashboard-activity sleep-nights"
            aria-label="Sleep by night"
          >
            <thead>
              <tr>
                <th>Night</th>
                <th>Time in bed</th>
                <th>Asleep</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              {days.toReversed().map((day) => {
                const reading = byDay.get(day);
                return (
                  <tr key={day}>
                    <th scope="row" data-current={day === selected.day}>
                      <span className="day-label" aria-label={formatDay(day)}>
                        <small>{weekday.format(dayDate(day))}</small>
                        {shortDate.format(dayDate(day))}
                      </span>
                    </th>
                    <td>
                      <button
                        className="heat-cell"
                        data-day={reading && day}
                        aria-pressed={day === selected.day}
                        tabIndex={day === selected.day ? 0 : -1}
                        aria-label={
                          reading
                            ? stagesOf(reading)
                                .map((s) => `${s.label} ${duration(s.minutes)}`)
                                .join(" · ")
                            : "Not recorded"
                        }
                      >
                        {reading && (
                          <span
                            className="sleep-bar"
                            style={{
                              width: (inBed(reading) / longest) * 100 + "%",
                            }}
                          >
                            <StageBar reading={reading} />
                          </span>
                        )}
                      </button>
                    </td>
                    <td>{reading ? duration(reading.sleepMinutes) : "—"}</td>
                    <td>{reading?.sleep?.total ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </HeatScroll>
      )}
    </section>
  );
}

function Nights({ readings }: { readings: Night[] }) {
  const [through, setThrough] = useDay();
  const [period, setPeriod] = useState(14);
  const [picked, setPicked] = useState<string>();
  // Sources differ in what they measure, so the rest is left out.
  const cards = sleepMeasures.filter((kpi) =>
    readings.some((r) => kpi.of(r) !== null),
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
  const longest = Math.max(480, ...readings.map(inBed));
  return (
    <>
      <DayHead
        day={night?.day ?? through}
        through={night?.day === picked ? picked : through}
        onChange={(day) => {
          setThrough(day);
          setPicked(undefined);
        }}
      >
        <PeriodPicker
          periods={[7, 14, 30]}
          value={period}
          onChange={setPeriod}
        />
      </DayHead>
      {!night ? (
        <p className="panel tracker-empty">No nights in these {period} days.</p>
      ) : (
        <>
          <NightSummary reading={night} />
          <div className="kpis">
            {cards.map((kpi) => (
              <KpiCard
                key={kpi.label}
                series={kpi.series}
                icon={kpi.icon}
                label={kpi.label}
                {...sleepFigure(kpi, recorded, previous)}
                selected={kpi === selected}
                onSelect={() => setSelected(kpi)}
              />
            ))}
          </div>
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
          <NightsPanel
            days={days}
            byDay={byDay}
            recorded={recorded}
            selected={night}
            longest={longest}
            onSelect={setPicked}
          />
        </>
      )}
    </>
  );
}
