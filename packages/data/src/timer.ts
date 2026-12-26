import { todayKey } from "./days";
import { useDisplayPreference } from "./display-preference";
import { orpc } from "./orpc";
import { useProductWorkspace } from "./workspace";
import {
  canTime,
  duration,
  minutesPerDay,
  timerProgress,
  type Activity,
  type Timer,
  type TimerAction,
  type TimerPlan,
} from "@newfront/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

/** The running timer, or null. It is kept on the server, so every device shows it. */
export function useTimer() {
  const { workspaceId } = useProductWorkspace();
  return useQuery(orpc.timer.get.queryOptions({ input: { workspaceId } }));
}
/**
 * The running timer with the activity it measures, or null for either while there is
 * none, and the activities one can be started for. Undefined until they are loaded.
 */
export function useTimedActivity() {
  const { workspaceId } = useProductWorkspace();
  const timer = useTimer().data;
  const tracker = useQuery(
    orpc.tracker.list.queryOptions({
      input: { workspaceId, through: todayKey(), days: 1 },
    }),
  );
  if (timer === undefined || !tracker.data) return;
  const { items } = tracker.data;
  const item = items.find(({ id }) => id === timer?.activity);
  return {
    running: timer && item ? { timer, item } : null,
    items: items.filter(canTime),
  };
}
function useStartTimer() {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const start = useMutation(
    orpc.timer.start.mutationOptions({
      networkMode: "always",
      onSuccess: (_, { id, activity, startedAt, plan }) =>
        cache.setQueryData(
          orpc.timer.get.queryKey({ input: { workspaceId } }),
          () => ({ id, activity, startedAt, plan }),
        ),
      // A conflict means another one runs. This shows it.
      onError: () => cache.invalidateQueries({ queryKey: orpc.timer.key() }),
    }),
  );
  return {
    pending: start.isPending,
    start: (activity: Activity, plan?: TimerPlan) =>
      start.mutateAsync({
        workspaceId,
        id: crypto.randomUUID(),
        activity: activity.id,
        startedAt: new Date().toISOString(),
        plan,
      }),
  };
}
export function useAdjustTimer({ id }: Timer) {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const adjust = useMutation(
    orpc.timer.adjust.mutationOptions({
      networkMode: "always",
      onSuccess: (timer) =>
        cache.setQueryData(
          orpc.timer.get.queryKey({ input: { workspaceId } }),
          () => timer,
        ),
      // It may have changed on another device. This shows it.
      onError: () => cache.invalidateQueries({ queryKey: orpc.timer.key() }),
    }),
  );
  return {
    failed: adjust.isError,
    adjust: (action: TimerAction) => {
      if (!adjust.isPending)
        adjust.mutate({
          workspaceId,
          id,
          action,
          at: new Date().toISOString(),
        });
    },
  };
}
const startProblem = (error: unknown) =>
  error instanceof Error && "code" in error && error.code === "CONFLICT"
    ? "Couldn’t start. Another timer may be running."
    : "Couldn’t start the timer. Check your connection and try again.";
/** What to time, which starts as the last choice, and starting it. */
export function useTimerStart(items: Activity[]) {
  const { start, pending } = useStartTimer();
  const [problem, setProblem] = useState<string | null>(null);
  const [last, setLast] = useDisplayPreference("timer-activity");
  const item = items.find(({ id }) => id === last) ?? items[0];
  return {
    item,
    choose: setLast,
    pending,
    problem,
    clearProblem: () => setProblem(null),
    start: (plan?: TimerPlan) => {
      if (!item) return;
      setProblem(null);
      start(item, plan).catch((error: unknown) =>
        setProblem(startProblem(error)),
      );
    },
  };
}

export const clockTime = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});
/** Whole minutes to log, at least one and at most a day. */
export const minutesOf = (timer: Timer) =>
  Math.min(
    minutesPerDay,
    Math.max(1, Math.round(timerProgress(timer, Date.now()).focused / 60)),
  );

/** Counts up as "4:05" or "1:04:05", or down to the end of a planned phase. */
export function useRunning(timer: Timer, item: Activity) {
  const { adjust, failed } = useAdjustTimer(timer);
  const [, tick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(interval);
  }, []);
  const now = Date.now();
  const { plan, startedAt } = timer;
  const { phase, round, focused, left, length } = timerProgress(timer, now);
  const paused = !!timer.pausedAt;
  const done = phase === "done";
  const resting = phase === "rest";
  const seconds = left ?? focused;
  const two = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minute = Math.floor(seconds / 60) % 60;
  /** Rounded up when counting down, so the last minute isn't zero. */
  const minutes =
    left === null ? Math.floor(seconds / 60) : Math.ceil(seconds / 60);
  const end = left === null ? "" : clockTime.format(now + left * 1000);
  return {
    plan,
    phase,
    round,
    paused,
    done,
    resting,
    name: resting ? "Break" : item.name,
    /** Names it and says where it stands, for assistive technology. */
    label: `${item.name} timer, ${
      done
        ? "time is up"
        : (resting ? "break, " : "") +
          duration(minutes) +
          (plan ? " left" : "") +
          (paused ? ", paused" : "")
    }`,
    /** How much of the phase has passed, from 0 to 1, or null without an end. */
    passed: left === null ? null : 1 - left / length,
    minutes,
    text: `${hours ? hours + ":" + two(minute) : minute}:${two(seconds % 60)}`,
    status: paused
      ? "Paused"
      : done
        ? "Time is up"
        : !plan
          ? `Since ${clockTime.format(new Date(startedAt))}`
          : resting
            ? `Until ${end}`
            : plan.rest === null
              ? `Ends ${end}`
              : `Round ${round + 1} · Break at ${end}`,
    adjust,
    /** The last change couldn't be saved. */
    failed,
  };
}
export type RunningState = ReturnType<typeof useRunning>;

type Phase = RunningState["phase"];
const phaseNotice = (phase: Phase, { name }: Activity) =>
  phase === "done"
    ? `${name} time is up`
    : phase === "rest"
      ? "Time for a break"
      : `Break is over. Back to ${name}`;
/** Announces a phase that ended by itself, not one ended by hand. */
export function usePhaseEnds(
  timer: Timer,
  { phase, round }: RunningState,
  item: Activity,
  announce: (notice: string) => void,
) {
  const reached = useRef({ timer, phase, round });
  useEffect(() => {
    const last = reached.current;
    reached.current = { timer, phase, round };
    if (last.timer !== timer) return;
    if (last.phase === phase && last.round === round) return;
    announce(phaseNotice(phase, item));
    // Only reaching another phase announces something.
  }, [timer, phase, round]);
}
/** The next phases to end if nothing changes, with what to say at each. */
export function comingPhaseEnds(timer: Timer, item: Activity, count: number) {
  const ends: { at: number; notice: string }[] = [];
  if (timer.pausedAt) return ends;
  let now = Date.now();
  while (ends.length < count) {
    const { left } = timerProgress(timer, now);
    // Without an end, or past it.
    if (!left) break;
    now += left * 1000;
    const { phase } = timerProgress(timer, now);
    ends.push({ at: now, notice: phaseNotice(phase, item) });
  }
  return ends;
}
