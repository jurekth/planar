import {
  duration,
  minutesPerDay,
  roundsPerSet,
  type TimerPlan,
} from "@newfront/domain";
import { useState } from "react";
import { useDisplayPreference } from "./display-preference";

export const timerModes = [
  { value: "duration", label: "Duration" },
  { value: "pomodoro", label: "Pomodoro" },
  { value: "open", label: "No limit" },
] as const;
export type TimerMode = (typeof timerModes)[number]["value"];
export const commonLengths = [15, 25, 45, 60];
export const commonRhythms = [
  { focus: 25, rest: 5 },
  { focus: 50, rest: 10 },
  { focus: 90, rest: 20 },
];
/** Undefined while its field is empty. */
type Rhythm = { focus?: number; rest?: number };

/** How long to time for. It opens on what was chosen last. */
export function useTimerForm() {
  const [savedMode, setMode] = useDisplayPreference("timer-mode");
  const [savedLength, setLength] = useDisplayPreference("timer-length", "25");
  const [savedFocus, setFocus] = useDisplayPreference("timer-focus", "25");
  const [savedRest, setRest] = useDisplayPreference("timer-rest", "5");
  const [long, setLong] = useDisplayPreference("timer-long-rest", "on");
  const [length, setDraft] = useState<number | undefined>(Number(savedLength));
  const [rhythm, setRhythm] = useState<Rhythm>({
    focus: Number(savedFocus),
    rest: Number(savedRest),
  });
  const mode: TimerMode =
    timerModes.find(({ value }) => value === savedMode)?.value ?? "duration";
  const { focus, rest } = rhythm;
  const longRest = rest && Math.min(minutesPerDay, rest * 3);
  return {
    mode,
    setMode: (mode: TimerMode) => setMode(mode),
    length,
    setLength: (minutes: number | undefined) => {
      setDraft(minutes);
      if (minutes) setLength(String(minutes));
    },
    rhythm,
    setRhythm: (next: Rhythm) => {
      setRhythm(next);
      if (next.focus) setFocus(String(next.focus));
      if (next.rest) setRest(String(next.rest));
    },
    longBreak: {
      on: long === "on",
      set: (on: boolean) => setLong(on ? "on" : "off"),
      note: `${longRest ? duration(longRest) + " after" : "After"} ${roundsPerSet} rounds`,
    },
    ready:
      mode === "duration" ? !!length : mode === "open" || (!!focus && !!rest),
    /** What to start with once it is ready. No limit has no plan. */
    plan: (): TimerPlan | undefined =>
      mode === "duration"
        ? { focus: length!, rest: null }
        : mode === "pomodoro"
          ? {
              focus: focus!,
              rest: rest!,
              longRest: long === "on" ? longRest : undefined,
            }
          : undefined,
  };
}
