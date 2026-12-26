import { useState, type CSSProperties } from "react";
import { level } from "@newfront/domain";
import {
  CalendarIcon,
  ClockIcon,
  HabitsIcon,
  InsightsIcon,
  MealsIcon,
  PauseIcon,
  PianoIcon,
  PlayIcon,
  RainIcon,
  SleepIcon,
  WavesIcon,
  WindIcon,
} from "@newfront/ui/components/icons";
import { Segmented } from "@newfront/ui/components/segmented";
import { FoodPart } from "./parts/food";
import { InsightsPart } from "./parts/insights";
import { PlanPart } from "./parts/plan";
import { SleepPart } from "./parts/sleep";
import { WeekPart } from "./parts/week";
import { useSampleTimer } from "./sample-timer";
import { sampleDashboard, sampleHabitYear } from "./sample";

const areas = [
  {
    label: "Calendar & todos",
    icon: CalendarIcon,
    color: "blue",
    example: PlanExample,
  },
  {
    label: "Sleep & health",
    icon: SleepIcon,
    color: "purple",
    example: SleepExample,
  },
  {
    label: "Habits & timer",
    icon: HabitsIcon,
    color: "green",
    example: HabitsTimerDemo,
  },
  { label: "Meals", icon: MealsIcon, color: "pink", example: FoodPart },
  {
    label: "Insights & review",
    icon: InsightsIcon,
    color: "orange",
    example: ReviewExample,
  },
] as const;

export function InteractiveShowcase({ today }: { today: string }) {
  const [area, setArea] = useState<(typeof areas)[number]>(areas[0]);
  const Example = area.example;
  return (
    <div className="showcase">
      <div className="topic-filter" role="group" aria-label="Planar areas">
        {areas.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={item === area}
            data-color={item.color}
            onClick={() => setArea(item)}
          >
            <item.icon size={20} />
            {item.label}
          </button>
        ))}
      </div>
      <div className="showcase-stage">
        <Example today={today} />
      </div>
    </div>
  );
}

function PlanExample({ today }: { today: string }) {
  return <PlanPart today={today} showProgress />;
}

function ReviewExample({ today }: { today: string }) {
  return (
    <>
      <InsightsPart today={today} id="sample-insights" />
      <WeekPart today={today} />
    </>
  );
}

function SleepExample({ today }: { today: string }) {
  const [{ scores, ages }] = useState(() => sampleDashboard(today));
  const latestAge = ages.at(-1);
  return (
    <>
      <SleepPart today={today} />
      <div className="demo-stat-strip">
        {scores.map(({ series, value, label }) => (
          <p
            data-color={series === "sleepScore" ? "purple" : "orange"}
            key={series}
          >
            {label} score <strong>{value}</strong>
          </p>
        ))}
        {latestAge && (
          <p data-color="blue">
            Wearable age <strong>{latestAge.age.toFixed(1)}</strong>
          </p>
        )}
      </div>
    </>
  );
}

const presets = [
  { value: "25", label: "25 / 5", seconds: 25 * 60 },
  { value: "50", label: "50 / 10", seconds: 50 * 60 },
  { value: "90", label: "90 / 20", seconds: 90 * 60 },
] as const;

const ambientSounds = [
  { id: "rain", label: "Rain", icon: RainIcon },
  { id: "waves", label: "Waves", icon: WavesIcon },
  { id: "wind", label: "Wind", icon: WindIcon },
  { id: "piano", label: "Piano", icon: PianoIcon },
] as const;

function HabitsTimerDemo({ today }: { today: string }) {
  const shownDays = 180;
  const [{ habits, rows }] = useState(() => {
    const { habits, rows } = sampleHabitYear(today);
    return { habits, rows: rows.slice(-shownDays) };
  });
  const [id, setId] = useState<string>("reading");
  const habit = habits.find((item) => item.id === id) ?? habits[0]!;
  const levels = rows.map(({ totals }) => level(habit, totals[habit.id]));

  const [preset, setPreset] = useState<(typeof presets)[number]["value"]>("25");
  const timer = useSampleTimer(19 * 60 + 42);
  const [sounds, setSounds] = useState<string[]>(["rain", "piano"]);

  const totalSeconds = presets.find((item) => item.value === preset)!.seconds;
  const progress = Math.max(0, 1 - timer.seconds / totalSeconds);

  return (
    <div className="demo-habits-layout">
      <div className="part-habits">
        <span className="demo-kicker" data-color={habit.color}>
          Habits · 180-day view
        </span>
        <div
          className="habit-words demo-habit-words"
          role="group"
          aria-label="Habit"
        >
          {habits.map((item) => (
            <button
              key={item.id}
              type="button"
              data-color={item.color}
              aria-pressed={item === habit}
              onClick={() => setId(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
        <div
          className="habit-days demo-habit-days"
          data-color={habit.color}
          aria-hidden="true"
        >
          {levels.map((size, i) => (
            <i
              key={rows[i]!.day}
              data-size={size}
              style={{ "--at": i / levels.length } as CSSProperties}
            />
          ))}
        </div>
        <p className="part-told" aria-live="polite" data-color={habit.color}>
          {habit.name} on <strong>{levels.filter(Boolean).length}</strong> of
          the last {shownDays} days
        </p>
      </div>

      <div className="demo-timer-card" data-color={habit.color}>
        <div className="demo-timer-head">
          <span className="demo-kicker" data-color={habit.color}>
            <ClockIcon size={13} /> Focus timer
          </span>
          <Segmented
            aria-label="Pomodoro interval"
            options={presets.map(({ value, label }) => ({ value, label }))}
            value={preset}
            onValueChange={(next) => {
              setPreset(next);
              const chosen = presets.find((p) => p.value === next)!;
              timer.reset(chosen.seconds);
            }}
          />
        </div>
        <div className="demo-timer-clock">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx={50} cy={50} r={42} className="demo-timer-track" />
            <circle
              cx={50}
              cy={50}
              r={42}
              pathLength={100}
              strokeDasharray={`${Math.max(4, progress * 100)} 100`}
              transform="rotate(-90 50 50)"
              className="demo-timer-fill"
            />
          </svg>
          <div>
            <strong>{timer.timeLeft}</strong>
            <span>{habit.name} · Pomodoro</span>
          </div>
        </div>
        <div className="demo-timer-actions">
          <button
            type="button"
            className="ui-button ui-button-primary ui-button-sm"
            onClick={() => timer.toggle(totalSeconds)}
          >
            {timer.running ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
            {timer.running ? "Pause" : "Start focus"}
          </button>
          <button
            type="button"
            className="ui-button ui-button-secondary ui-button-sm"
            onClick={timer.extend}
          >
            +5m
          </button>
        </div>
        <div
          className="demo-sound-chips"
          role="group"
          aria-label="Ambient sounds"
        >
          {ambientSounds.map(({ id: soundId, label, icon: Icon }) => {
            const active = sounds.includes(soundId);
            return (
              <button
                key={soundId}
                type="button"
                className="ui-pill"
                data-pressed={active || undefined}
                aria-pressed={active}
                onClick={() =>
                  setSounds((list) =>
                    list.includes(soundId)
                      ? list.filter((s) => s !== soundId)
                      : [...list, soundId],
                  )
                }
              >
                <Icon size={13} />
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
