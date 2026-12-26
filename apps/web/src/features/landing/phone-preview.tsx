import { useState } from "react";
import {
  BellIcon,
  CheckIcon,
  ClockIcon,
  PauseIcon,
  PlayIcon,
  RainIcon,
  SleepIcon,
  WorkoutsIcon,
} from "@newfront/ui/components/icons";
import { hours, stagesOf } from "@newfront/data/night";
import { clock, time, whole } from "@newfront/data/vitals";
import { Segmented } from "@newfront/ui/components/segmented";
import { PlanarMark } from "@/components/planar-mark";
import { useSampleTimer } from "./sample-timer";
import { sampleDashboard } from "./sample";

export type PhoneScreen = "today" | "timer" | "sleep" | "reminders";

const screenOptions: readonly { value: PhoneScreen; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "timer", label: "Timer" },
  { value: "sleep", label: "Sleep" },
  { value: "reminders", label: "Alerts" },
];

/** An interactive Android phone frame showing Planar's companion screens over sample data. */
export function PhonePreview({ today }: { today: string }) {
  const [screen, setScreen] = useState<PhoneScreen>("today");
  const timer = useSampleTimer(16 * 60 + 40);
  const [rainOn, setRainOn] = useState(true);
  const [checked, setChecked] = useState<string[]>([]);
  const [dashboard] = useState(() => sampleDashboard(today));
  const { night } = dashboard;
  const stages = stagesOf(night);
  const sleepScore = dashboard.scores.find(
    ({ series }) => series === "sleepScore",
  );
  const activityScore = dashboard.scores.find(
    ({ series }) => series === "activityScore",
  );

  return (
    <div className="phone-showcase">
      <Segmented
        aria-label="Companion screen"
        options={screenOptions}
        value={screen}
        onValueChange={setScreen}
      />
      <div
        className="phone-device"
        role="region"
        aria-label="Planar mobile companion preview"
      >
        <div className="phone-status" aria-hidden="true">
          <span>9:41</span>
          <span className="phone-pill" />
          <span>5G · 84%</span>
        </div>
        <div className="phone-body">
          <div className="phone-appbar">
            <span className="phone-brand">
              <PlanarMark />
              Planar
            </span>
            <span className="demo-badge">Sample</span>
          </div>

          {screen === "today" && (
            <div className="phone-stack">
              <div className="phone-scores">
                <div className="phone-tile" data-color="purple">
                  <small>Sleep</small>
                  <strong>{sleepScore!.value}</strong>
                  <span>{time(night.sleepMinutes)}</span>
                </div>
                <div className="phone-tile" data-color="orange">
                  <small>Activity</small>
                  <strong>{activityScore!.value}</strong>
                  <span>{whole()(night.steps!)} steps</span>
                </div>
              </div>
              <div className="phone-card">
                <span className="phone-card-title">Up next</span>
                <ul className="phone-list">
                  {dashboard.events.slice(0, 3).map((ev) => (
                    <li key={ev.id} data-color={ev.content.color}>
                      <i />
                      <span>{ev.content.title}</span>
                      <time>{clock(ev.content.minute)}</time>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="phone-card">
                <span className="phone-card-title">Due today</span>
                <ul className="phone-todos">
                  {dashboard.todos.slice(0, 2).map((item) => {
                    const done = checked.includes(item.id);
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-pressed={done}
                          onClick={() =>
                            setChecked((ids) =>
                              ids.includes(item.id)
                                ? ids.filter((id) => id !== item.id)
                                : [...ids, item.id],
                            )
                          }
                        >
                          <span className="phone-check" data-done={done}>
                            {done && <CheckIcon size={10} />}
                          </span>
                          <span data-done={done}>{item.content.title}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}

          {screen === "timer" && (
            <div className="phone-stack phone-center">
              <span className="phone-kicker" data-color="purple">
                Learning · Round 2 of 4
              </span>
              <div className="phone-ring" data-color="purple">
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <circle cx={50} cy={50} r={42} className="phone-ring-track" />
                  <circle
                    cx={50}
                    cy={50}
                    r={42}
                    pathLength={100}
                    strokeDasharray={(timer.seconds / (25 * 60)) * 100 + " 100"}
                    transform="rotate(-90 50 50)"
                    className="phone-ring-fill"
                  />
                </svg>
                <div className="phone-ring-text">
                  <strong>{timer.timeLeft}</strong>
                  <span>{timer.running ? "Focus" : "Paused"}</span>
                </div>
              </div>
              <div className="phone-controls">
                <button
                  type="button"
                  className="ui-button ui-button-primary ui-button-sm"
                  onClick={() => timer.toggle(25 * 60)}
                >
                  {timer.running ? (
                    <PauseIcon size={13} />
                  ) : (
                    <PlayIcon size={13} />
                  )}
                  {timer.running ? "Pause" : "Resume"}
                </button>
                <button
                  type="button"
                  className="ui-button ui-button-secondary ui-button-sm"
                  aria-pressed={rainOn}
                  onClick={() => setRainOn((on) => !on)}
                >
                  <RainIcon size={13} />
                  {rainOn ? "Rain on" : "Rain off"}
                </button>
              </div>
              <p className="phone-caption">Sample timer · Sound off</p>
            </div>
          )}

          {screen === "sleep" && (
            <div className="phone-stack">
              <div className="phone-card" data-color="purple">
                <span className="phone-card-title">
                  <SleepIcon size={13} /> Last night
                </span>
                <div className="phone-big">
                  <strong>{time(night.sleepMinutes)}</strong>
                  <span>{hours(night)}</span>
                </div>
                <div className="phone-stages" aria-label="Sleep stages">
                  {stages.map((stage) => (
                    <span
                      key={stage.series}
                      style={{ flex: stage.minutes }}
                      data-series={stage.series}
                    />
                  ))}
                </div>
                <div className="phone-stage-legend">
                  {stages.map((stage) => (
                    <span key={stage.series}>
                      {stage.label} {time(stage.minutes)}
                    </span>
                  ))}
                </div>
              </div>
              <div className="phone-card">
                <span className="phone-card-title">
                  <WorkoutsIcon size={13} /> Health & wearables
                </span>
                <p className="phone-note">
                  Sync sleep, heart rate, steps and workouts with Google Health.
                </p>
              </div>
            </div>
          )}

          {screen === "reminders" && (
            <div className="phone-stack">
              <span className="phone-kicker">Scheduled 30 days ahead</span>
              <div className="phone-notif">
                <BellIcon size={14} />
                <div>
                  <strong>Stand-up in 15 min</strong>
                  <span>9:00 AM · Calendar</span>
                </div>
              </div>
              <div className="phone-notif">
                <ClockIcon size={14} />
                <div>
                  <strong>Ana’s birthday (turns 34)</strong>
                  <span>9:00 AM · People</span>
                </div>
              </div>
              <div className="phone-notif">
                <CheckIcon size={14} />
                <div>
                  <strong>Book train tickets</strong>
                  <span>Due today · Todo</span>
                </div>
              </div>
              <p className="phone-caption">
                Delivered locally on your phone — no cloud push tracking.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
