import {
  type AgeMethod,
  ageOn,
  biologicalAgeFrom,
  type BloodEstimate,
  estimateBloodAges,
  estimateWearableAges,
  type WearableEstimate,
  type WearableFactor,
  type WearableNeed,
} from "@newfront/domain";
import { dayDate, formatDay, offsetDay, todayKey } from "./days";
import { useHealth } from "./health";
import { useProfile } from "./profile";
import { useRecords } from "./records";
import { smoothPath } from "./smooth-path";
import { time } from "./vitals";

export type AgeEstimate = BloodEstimate | WearableEstimate;

export type AgeState =
  | { kind: "loading" }
  | { kind: "failed"; retry: () => void }
  | { kind: "birthDate" }
  | { kind: "young" }
  /** `needs` says what to record. */
  | { kind: "missing"; needs: string }
  | { kind: "ready"; estimates: AgeEstimate[]; latest: AgeEstimate };

/** "a, b, and c" */
const listed = (names: string[]) =>
  names.length < 3
    ? names.join(" and ")
    : `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;

export const needNames: Record<WearableNeed, string> = {
  sleep: "sleep",
  steps: "steps",
  active: "active time",
  restingHeartRate: "resting heart rate",
};

export function bloodNeeds(markers: string[]) {
  const names = markers.map((name) =>
    name === "C-reactive protein" ? name : name.toLowerCase(),
  );
  return `Needs recent results for ${listed(names)}.`;
}

export function wearableNeeds(missing: { id: WearableNeed; days: number }[]) {
  const days = Math.max(...missing.map((m) => m.days));
  const names = listed(missing.map((m) => needNames[m.id]));
  return `Needs ${days} more ${days === 1 ? "day" : "days"} of ${names}.`;
}

/** What sets the methods apart, in the order the choice compares them. */
export const ageMethods: Record<
  AgeMethod,
  {
    label: string;
    summary: string;
    /** Where missing data is added. */
    source: { to: "/clinical" | "/connections"; label: string };
  }
> = {
  blood: {
    label: "Blood tests",
    summary: "9 blood markers · updates per check-up",
    source: { to: "/clinical", label: "Open clinical" },
  },
  wearable: {
    label: "Wearable",
    summary: "30-day sleep, steps, active time & HR · updates daily",
    source: { to: "/connections", label: "Open connections" },
  },
};

export const methodIds = Object.keys(ageMethods) as AgeMethod[];

/** Both methods' estimates, or what each still needs. */
export function useAgeStates(): Record<AgeMethod, AgeState> {
  const profile = useProfile();
  const records = useRecords();
  const health = useHealth();
  const state = (
    queries: { isError: boolean; data?: unknown; refetch: () => unknown }[],
    estimate: (birthDate: string) => {
      estimates: AgeEstimate[];
      needs: () => string;
    },
  ): AgeState => {
    const waiting = [profile, ...queries].filter((q) => !q.data);
    if (waiting.some((q) => q.isError))
      return {
        kind: "failed",
        retry: () => waiting.forEach((q) => void q.refetch()),
      };
    if (!profile.data || waiting.length) return { kind: "loading" };
    const { birthDate } = profile.data;
    if (!birthDate) return { kind: "birthDate" };
    if (ageOn(birthDate, todayKey()) < biologicalAgeFrom)
      return { kind: "young" };
    const { estimates, needs } = estimate(birthDate);
    const latest = estimates.at(-1);
    return latest
      ? { kind: "ready", estimates, latest }
      : { kind: "missing", needs: needs() };
  };
  return {
    blood: state([records], (birthDate) => {
      const { estimates, missing } = estimateBloodAges(
        records.data!.flatMap(({ day, content }) =>
          content.kind === "clinical"
            ? [
                {
                  day,
                  name: content.name,
                  unit: content.unit,
                  value: content.value,
                },
              ]
            : [],
        ),
        birthDate,
      );
      return { estimates, needs: () => bloodNeeds(missing) };
    }),
    wearable: state([records, health], (birthDate) => {
      // Today's steps and active time are still adding up.
      const through = offsetDay(todayKey(), -1);
      const { estimates, missing } = estimateWearableAges(
        health.data!.readings.filter((r) => r.day <= through),
        records.data!.flatMap(({ day, content }) =>
          content.kind === "workout" && content.sport === "strength"
            ? [{ day, minutes: content.minutes }]
            : [],
        ),
        birthDate,
      );
      return { estimates, needs: () => wearableNeeds(missing) };
    }),
  };
}

/** The chosen method's estimate. The method is unknown until the profile loads. */
export function useBiologicalAge(): { method?: AgeMethod; state: AgeState } {
  const method = useProfile().data?.ageMethod;
  const states = useAgeStates();
  // Without a profile both methods are equally loading or failed.
  return { method, state: states[method ?? "blood"] };
}

export function ageDifference({ age, biologicalAge }: AgeEstimate) {
  const years = Math.abs(biologicalAge - age).toFixed(1);
  if (years === "0.0") return "Same as calendar age";
  return `${years} yrs ${biologicalAge < age ? "younger" : "older"}`;
}

/** Years added or removed, with their sign. */
export function signedYears(value: number) {
  const text = Math.abs(value).toFixed(1);
  return text === "0.0" ? "0" : (value < 0 ? "−" : "+") + text;
}
export const wearableFactors: Record<
  WearableFactor,
  { label: string; format: (value: number) => string }
> = {
  sleep: { label: "Time asleep", format: time },
  bedtime: { label: "Bedtime varies by", format: time },
  steps: {
    label: "Steps",
    format: (v) => (Math.round(v / 100) * 100).toLocaleString("en-US"),
  },
  active: { label: "Active time a week", format: time },
  restingHeartRate: {
    label: "Resting heart rate",
    format: (v) => Math.round(v) + " bpm",
  },
  strength: { label: "Strength a week", format: time },
};

/** More dots than this hide the line, so only the latest stays. */
const maxDots = 6;
/**
 * Estimates against calendar age on one scale, in a square of 100 by 100 whose y
 * runs downwards. It takes two for a line.
 */
export function plotAges(estimates: AgeEstimate[]) {
  if (estimates.length < 2) return null;
  const all = estimates.flatMap((e) => [e.age, e.biologicalAge]);
  const low = Math.min(...all);
  const spread = Math.max(...all) - low || 1;
  const y = (value: number) => 90 - ((value - low) / spread) * 80;
  const start = dayDate(estimates[0]!.day).getTime();
  const length = dayDate(estimates.at(-1)!.day).getTime() - start;
  const points = estimates.map((e) => ({
    day: e.day,
    x: ((dayDate(e.day).getTime() - start) / length) * 100,
    y: y(e.biologicalAge),
    calendar: y(e.age),
    /** As in "March 3, 2026 · 41.2". */
    text: `${formatDay(e.day)} · ${e.biologicalAge.toFixed(1)}`,
  }));
  const biological = smoothPath(points);
  return {
    points,
    dots: points.length > maxDots ? points.slice(-1) : points,
    biological,
    calendar: smoothPath(points.map((p) => ({ x: p.x, y: p.calendar }))),
    /** The area between the two. */
    gap: `${biological}L100,${points.at(-1)!.calendar}L0,${points[0]!.calendar}Z`,
  };
}
