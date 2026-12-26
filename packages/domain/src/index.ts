import { z } from "zod";
import { activityId, amount, itemColors } from "./values";
export * from "./values";
export * from "./figures";
export * from "./habits";
export * from "./wellness";
export * from "./body";
export * from "./nutrition-goals";
export * from "./heart";
export * from "./nutrients";
export * from "./foods";
export * from "./changes";
export * from "./dishes";
export * from "./records";
export * from "./workouts";
export * from "./scores";
export * from "./biological-age";
export * from "./blood-age";
export * from "./wearable-age";
export * from "./patterns";
export * from "./calendar";
export * from "./projects";
export * from "./todos";
export * from "./people";
export * from "./goals";
export * from "./notifications";
export * from "./credentials";
export * from "./themes";
export const UserIdSchema = z.string().min(1).max(128);
export const minutesPerDay = 1440;
/** The longest history one request can ask for: ten years. */
export const historyDays = 3660;
/** Archived activities come on top. */
export const maxActivities = 24;
export const kinds = ["time", "count", "answer", "rating"] as const;
export type Kind = (typeof kinds)[number];
/** What an activity can be shown as, in the order they are offered. */
export const activityIcons = [
  "clock",
  "number",
  "check",
  "star",
  "target",
  "tag",
  "pulse",
  "steps",
  "dumbbell",
  "bike",
  "swim",
  "ball",
  "mountain",
  "heart",
  "flame",
  "bolt",
  "sun",
  "moon",
  "bed",
  "smile",
  "leaf",
  "paw",
  "droplet",
  "coffee",
  "wine",
  "meal",
  "pill",
  "book",
  "learning",
  "pencil",
  "code",
  "briefcase",
  "money",
  "bag",
  "home",
  "car",
  "people",
  "chat",
  "phone",
  "tv",
  "game",
  "play",
  "music",
  "palette",
  "camera",
] as const;
export type ActivityIconName = (typeof activityIcons)[number];
/** Durations and quantities accumulate over a day. Answers and ratings replace. */
export function measured(kind: Kind) {
  return kind === "time" || kind === "count";
}
export const definition = z
  .object({
    id: activityId,
    name: z.string().trim().min(1).max(40),
    icon: z.enum(activityIcons),
    color: z.enum(itemColors),
    kind: z.enum(kinds),
    /** The value that reaches the darkest shade. A display scale, not a goal. */
    full: amount.positive().nullable(),
    unit: z.string().trim().min(1).max(12).nullable(),
    /** No longer tracked. Its entries stay and can't be changed. */
    archived: z.boolean(),
  })
  .refine((a) => measured(a.kind) === (a.full !== null))
  .refine((a) => a.kind === "count" || a.unit === null)
  .refine((a) => a.kind !== "time" || validValue("time", a.full!));
export type Activity = z.infer<typeof definition>;
const suggested: Omit<Activity, "archived">[] = [
  {
    id: "gym",
    name: "Gym",
    icon: "dumbbell",
    color: "orange",
    kind: "answer",
    full: null,
    unit: null,
  },
  {
    id: "running",
    name: "Running",
    icon: "pulse",
    color: "green",
    kind: "count",
    full: 5,
    unit: "km",
  },
  {
    id: "climbing",
    name: "Climbing",
    icon: "mountain",
    color: "purple",
    kind: "answer",
    full: null,
    unit: null,
  },
  {
    id: "reading",
    name: "Reading",
    icon: "book",
    color: "blue",
    kind: "time",
    full: 60,
    unit: null,
  },
  {
    id: "Learning",
    name: "Learning",
    icon: "learning",
    color: "purple",
    kind: "time",
    full: 120,
    unit: null,
  },
  {
    id: "Work",
    name: "Work",
    icon: "briefcase",
    color: "gray",
    kind: "time",
    full: 480,
    unit: null,
  },
  {
    id: "Sleep",
    name: "Sleep",
    icon: "moon",
    color: "purple",
    kind: "time",
    full: 480,
    unit: null,
  },
  {
    id: "steps",
    name: "Steps",
    icon: "steps",
    color: "orange",
    kind: "count",
    full: 10000,
    unit: null,
  },
  {
    id: "meditation",
    name: "Meditation",
    icon: "sun",
    color: "teal",
    kind: "answer",
    full: null,
    unit: null,
  },
  {
    id: "mood",
    name: "Mood",
    icon: "smile",
    color: "pink",
    kind: "rating",
    full: null,
    unit: null,
  },
  {
    id: "energy",
    name: "Energy",
    icon: "bolt",
    color: "yellow",
    kind: "rating",
    full: null,
    unit: null,
  },
];
export const suggestions: Activity[] = suggested.map((item) => ({
  ...item,
  archived: false,
}));
/** Suggestions to offer. A health connection records sleep and steps by itself. */
export const suggestionsFor = (healthConnected: boolean) =>
  healthConnected
    ? suggestions.filter(({ id }) => id !== "Sleep" && id !== "steps")
    : suggestions;
/** Durations someone is awake to start and stop. Sleep is logged afterwards. */
export const canTime = ({ id, kind, archived }: Activity) =>
  kind === "time" && !archived && id !== "Sleep";
/** Focus rounds before a long break. */
export const roundsPerSet = 4;
/** Minutes to focus for. With a rest, both repeat until stopped. */
export const timerPlan = z.object({
  focus: z.int().min(1).max(minutesPerDay),
  rest: z.int().min(1).max(minutesPerDay).nullable(),
  /** Takes the place of the rest after every set of rounds. */
  longRest: z.int().min(1).max(minutesPerDay).optional(),
});
export type TimerPlan = z.infer<typeof timerPlan>;
/** One stretch of focus or rest. Times are seconds the timer has run. */
const timerPhase = z.object({
  rest: z.boolean(),
  /** Focus rounds that ended before it. */
  round: z.int().min(0),
  from: z.int().min(0),
  length: z.int().min(0),
  /** Seconds of focus before it. */
  focused: z.int().min(0),
});
type TimerPhase = z.infer<typeof timerPhase>;
/** A duration being measured. There is at most one. Without a plan it is open-ended. */
export const timer = z.object({
  id: z.uuid(),
  activity: activityId,
  startedAt: z.iso.datetime(),
  plan: timerPlan.optional(),
  /** Set while it is paused. */
  pausedAt: z.iso.datetime().optional(),
  /** Seconds left out since the start. */
  leftOut: z.int().optional(),
  /** The last phase changed by hand. Later ones follow from it and the plan. */
  phase: timerPhase.optional(),
});
export type Timer = z.infer<typeof timer>;
/** Seconds it has run. A clock running behind reads as none. */
function timerElapsed(
  { startedAt, pausedAt, leftOut = 0 }: Timer,
  now: number,
) {
  const until = pausedAt ? Date.parse(pausedAt) : now;
  return Math.max(
    0,
    Math.floor((until - Date.parse(startedAt)) / 1000) - leftOut,
  );
}
/** Seconds of focus once the timer has run for `elapsed`. */
const focusedAt = (
  { rest, from, length, focused }: TimerPhase,
  elapsed: number,
) => focused + (rest ? 0 : Math.max(0, Math.min(elapsed - from, length)));
/** What comes after a phase of a repeating plan that ends at `from`. */
function followingPhase(
  { focus, rest, longRest }: TimerPlan & { rest: number },
  phase: TimerPhase,
  from: number,
): TimerPhase {
  const focused = focusedAt(phase, from);
  if (phase.rest) {
    const round = phase.round + 1;
    return { rest: false, round, from, length: focus * 60, focused };
  }
  const endsSet = (phase.round + 1) % roundsPerSet === 0;
  const length = (endsSet && longRest ? longRest : rest) * 60;
  return { ...phase, rest: true, from, length, focused };
}
const repeats = (plan: TimerPlan): plan is TimerPlan & { rest: number } =>
  plan.rest !== null;
/** The phase a planned timer has reached. */
function currentPhase(timer: Timer, plan: TimerPlan, elapsed: number) {
  let phase: TimerPhase = timer.phase ?? {
    rest: false,
    round: 0,
    from: 0,
    length: plan.focus * 60,
    focused: 0,
  };
  if (repeats(plan))
    while (elapsed - phase.from >= phase.length)
      phase = followingPhase(plan, phase, phase.from + phase.length);
  return phase;
}
/**
 * Where a timer stands, in seconds. It follows from the timer and the clock, so
 * every device agrees and phases pass while none is open. Only focus counts as time spent.
 */
export function timerProgress(timer: Timer, now: number) {
  const { plan } = timer;
  const elapsed = timerElapsed(timer, now);
  if (!plan)
    return {
      phase: "focus",
      round: 0,
      focused: elapsed,
      left: null,
      length: null,
    } as const;
  const phase = currentPhase(timer, plan, elapsed);
  const { rest, round, from, length } = phase;
  const left = Math.max(0, length - Math.max(0, elapsed - from));
  return {
    phase: rest ? "rest" : left ? "focus" : "done",
    round,
    focused: focusedAt(phase, elapsed),
    left,
    length,
  } as const;
}
export const timerAction = z.enum(["pause", "resume", "extend", "skip"]);
export type TimerAction = z.infer<typeof timerAction>;
/** Minutes that extending adds. */
export const timerExtension = 5;
/** Changes a running timer, or returns null when the action doesn't fit its state. */
export function adjustTimer(
  timer: Timer,
  action: TimerAction,
  now: number,
): Timer | null {
  const { plan, pausedAt, leftOut = 0 } = timer;
  const elapsed = timerElapsed(timer, now);
  switch (action) {
    case "pause":
      return pausedAt
        ? timer
        : { ...timer, pausedAt: new Date(now).toISOString() };
    case "resume": {
      if (!pausedAt) return timer;
      const paused = Math.round((now - Date.parse(pausedAt)) / 1000);
      return {
        ...timer,
        pausedAt: undefined,
        leftOut: leftOut + Math.max(0, paused),
      };
    }
    // Lengthens the current phase.
    case "extend": {
      if (!plan) return null;
      const phase = currentPhase(timer, plan, elapsed);
      // Time since it ran out wasn't measured, so it doesn't use up the extension.
      const over = Math.max(0, elapsed - phase.from - phase.length);
      const length = Math.min(
        minutesPerDay * 60,
        phase.length + timerExtension * 60,
      );
      return { ...timer, leftOut: leftOut + over, phase: { ...phase, length } };
    }
    // Ends the current phase now. What was left of it isn't counted.
    case "skip": {
      if (!plan || !repeats(plan)) return null;
      const phase = currentPhase(timer, plan, elapsed);
      return { ...timer, phase: followingPhase(plan, phase, elapsed) };
    }
  }
}
/** What a day can record. Nothing done is no entry, so zero is never one. */
export const entryValue = amount.positive();
export const entries = z.partialRecord(activityId, entryValue);
export type Entries = z.infer<typeof entries>;
export function timeTotal(items: Activity[], values: Entries) {
  return items.reduce(
    (sum, a) => (a.kind === "time" ? sum + (values[a.id] ?? 0) : sum),
    0,
  );
}
export function validValue(kind: Kind, value: number) {
  if (kind === "count") return true;
  if (!Number.isInteger(value)) return false;
  switch (kind) {
    case "rating":
      return value <= 5;
    case "answer":
      return value === 1;
    case "time":
      return value <= minutesPerDay;
  }
}
export const change = z.object({
  previous: definition.nullable(),
  next: definition.nullable(),
});
export type Change = z.infer<typeof change>;
/** Applies one change, or returns null when it conflicts with the current list. */
function revise(items: Activity[], { previous, next }: Change) {
  const current = items.find((a) => a.id === (previous ?? next)?.id);
  const same = (a: Activity | null, b: Activity | undefined) =>
    a?.id === b?.id &&
    a?.name === b?.name &&
    a?.icon === b?.icon &&
    a?.color === b?.color &&
    a?.kind === b?.kind &&
    a?.full === b?.full &&
    a?.unit === b?.unit &&
    a?.archived === b?.archived;
  if (same(next, current)) return items;
  if (!same(previous, current)) return null;
  if (!next) return items.filter((a) => a !== current);
  // Recorded values depend on the kind and unit, so both stay fixed.
  if (
    current &&
    (next.id !== current.id ||
      next.kind !== current.kind ||
      next.unit !== current.unit)
  )
    return null;
  if (
    items.some(
      (a) => a !== current && a.name.toLowerCase() === next.name.toLowerCase(),
    )
  )
    return null;
  const tracked = items.filter((a) => a !== current && !a.archived);
  if (!next.archived && tracked.length >= maxActivities) return null;
  return current
    ? items.map((a) => (a === current ? next : a))
    : [...items, next];
}
/** Applies changes in order. Any conflict rejects all of them. */
export function reviseAll(items: Activity[], changes: Change[]) {
  return changes.reduce<Activity[] | null>(
    (result, change) => result && revise(result, change),
    items,
  );
}
export * from "./sample-day";
