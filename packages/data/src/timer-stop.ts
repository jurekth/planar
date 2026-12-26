import {
  dateKey,
  duration,
  minutesPerDay,
  timeTotal,
  type Activity,
  type Timer,
} from "@newfront/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { dayTitle, todayKey } from "./days";
import { orpc } from "./orpc";
import { clockTime, minutesOf } from "./timer";
import { useProductWorkspace } from "./workspace";

/** The measured time under review before it is added to a day, or discarded. */
export function useStopTimer(
  timer: Timer,
  item: Activity,
  /** Told what was added, if anything was. */
  onStopped: (added?: string) => void,
) {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const started = new Date(timer.startedAt);
  const startDay = dateKey(started);
  const [day, setDay] = useState(startDay);
  const [measured] = useState(() => minutesOf(timer));
  /** What was set by hand, where undefined is an empty field. */
  const [corrected, setCorrected] = useState<{ value: number | undefined }>();
  const tracker = useQuery(
    orpc.tracker.list.queryOptions({
      input: { workspaceId, through: day, days: 1 },
    }),
  );
  const totals = tracker.data?.rows[0]?.totals ?? {};
  const logged = totals[item.id];
  const room = minutesPerDay - timeTotal(tracker.data?.items ?? [], totals);
  const minutes = corrected ? corrected.value : Math.min(measured, room);
  const over = minutes !== undefined && minutes > room;
  const stop = useMutation(
    orpc.timer.stop.mutationOptions({
      networkMode: "always",
      onSuccess: (_, { entry }) => {
        cache.setQueryData(
          orpc.timer.get.queryKey({ input: { workspaceId } }),
          null,
        );
        void cache.invalidateQueries({ queryKey: orpc.tracker.list.key() });
        onStopped(
          entry
            ? `${duration(entry.minutes)} added to ${item.name}`
            : undefined,
        );
      },
      onError: () => {
        void cache.invalidateQueries({ queryKey: orpc.timer.key() });
        void cache.invalidateQueries({ queryKey: orpc.tracker.list.key() });
      },
    }),
  );
  const { error } = stop;
  const step = measured < 60 ? 1 : 5;
  return {
    started: `Started ${
      startDay === todayKey() ? "" : dayTitle(startDay) + " at "
    }${clockTime.format(started)}`,
    day,
    setDay,
    minutes,
    setMinutes: (value: number | undefined) => setCorrected({ value }),
    step,
    reach: Math.max(30, Math.ceil((measured * 1.5) / step) * step),
    /** Minutes the day still has. */
    room,
    note: [
      timer.plan?.rest && "Breaks not counted",
      logged !== undefined && `Adds to ${duration(logged)}`,
    ]
      .filter(Boolean)
      .join(" · "),
    /** Why this much can't be added to the day. */
    problem:
      room <= 0
        ? "That day already has 24 hours logged. Choose another day."
        : over
          ? `That day has only ${duration(room)} left.`
          : null,
    ready: !!minutes && !over,
    pending: stop.isPending,
    error: !error
      ? null
      : "code" in error &&
          (error.code === "CONFLICT" || error.code === "DAY_FULL")
        ? error.message
        : "Couldn’t save. Check your connection and try again.",
    save: () =>
      stop.mutate({
        workspaceId,
        id: timer.id,
        entry: { day, minutes: minutes! },
      }),
    discard: () => stop.mutate({ workspaceId, id: timer.id, entry: null }),
  };
}
