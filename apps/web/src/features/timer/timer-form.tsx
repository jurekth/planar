import type { ReactNode } from "react";
import { minutesPerDay, type TimerPlan, duration } from "@newfront/domain";
import {
  commonLengths,
  commonRhythms,
  timerModes,
  useTimerForm,
} from "@newfront/data/timer-form";
import { Button } from "@newfront/ui/components/button";
import { PlayIcon } from "@newfront/ui/components/icons";
import { Segmented } from "@newfront/ui/components/segmented";
import { Switch } from "@newfront/ui/components/primitives";
import { Amount, FigureInput } from "@/components/amount";
import "@/features/dashboard/editors.css";
import "./timer.css";

/** Chooses how long to time for. It opens on what was chosen last. */
export function TimerForm({
  children,
  pending,
  error,
  onStart,
}: {
  /** What is timed. */
  children: ReactNode;
  pending: boolean;
  error: string | null;
  onStart: (plan?: TimerPlan) => void;
}) {
  const { mode, length, rhythm, longBreak, ...form } = useTimerForm();
  return (
    <form
      className="entry-panel timer-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!pending && form.ready) onStart(form.plan());
      }}
    >
      {children}
      <Segmented
        aria-label="Timer type"
        options={timerModes}
        value={mode}
        onValueChange={form.setMode}
      />
      <div className="timer-plan">
        {mode === "duration" ? (
          <>
            <Amount
              label="Duration"
              time
              value={length}
              onChange={form.setLength}
              reach={60}
              step={5}
              max={minutesPerDay}
              disabled={pending}
            />
            <div className="common-amounts">
              {commonLengths.map((minutes) => (
                <Button
                  key={minutes}
                  size="sm"
                  variant="secondary"
                  aria-pressed={minutes === length}
                  disabled={pending}
                  onClick={() => form.setLength(minutes)}
                >
                  {duration(minutes)}
                </Button>
              ))}
            </div>
          </>
        ) : mode === "pomodoro" ? (
          <>
            <div className="timer-rhythm" role="group" aria-label="Pomodoro">
              {(["focus", "rest"] as const).map((part) => (
                <label key={part}>
                  <FigureInput
                    label={part === "focus" ? "Focus" : "Break"}
                    time
                    required
                    min={1}
                    max={minutesPerDay}
                    value={rhythm[part]}
                    onChange={(minutes) =>
                      form.setRhythm({ ...rhythm, [part]: minutes })
                    }
                  />
                  <small>{part === "focus" ? "Focus" : "Break"}</small>
                </label>
              ))}
            </div>
            <div className="common-amounts">
              {commonRhythms.map((common) => (
                <Button
                  key={common.focus}
                  size="sm"
                  variant="secondary"
                  aria-pressed={
                    rhythm.focus === common.focus && rhythm.rest === common.rest
                  }
                  disabled={pending}
                  onClick={() => form.setRhythm(common)}
                >
                  {common.focus} / {common.rest}
                </Button>
              ))}
            </div>
            <label className="timer-long-rest">
              <span>
                Long break
                <small>{longBreak.note}</small>
              </span>
              <Switch.Root
                checked={longBreak.on}
                disabled={pending}
                onCheckedChange={longBreak.set}
              >
                <Switch.Thumb />
              </Switch.Root>
            </label>
          </>
        ) : (
          <p>Counts up until you stop it.</p>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <footer>
        <Button type="submit" disabled={pending || !form.ready}>
          <PlayIcon />
          {pending ? "Starting…" : "Start"}
        </Button>
      </footer>
    </form>
  );
}
