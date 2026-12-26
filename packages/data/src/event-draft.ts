import {
  dayMinutes,
  daysCovered,
  endOf,
  eventContent,
  place,
  repeatRules,
  startOf,
  type EventContent,
  type RepeatRule,
} from "@newfront/domain";
import { useState } from "react";
import { repeatLabels } from "./events";

const never = "never" as const;
export const repeatOptions: {
  value: RepeatRule | typeof never;
  label: string;
}[] = [
  { value: never, label: "Never" },
  ...repeatRules.map((value) => ({ value, label: repeatLabels[value] })),
];

/** The rules of the form for a new or saved event. */
export function useEventDraft(
  initial: EventContent,
  draft: EventContent,
  onChange: (draft: EventContent) => void,
) {
  // Turning "All day" off again brings the earlier times back.
  const [times, setTimes] = useState(
    initial.allDay
      ? { minute: 9 * 60, length: 60 }
      : { minute: initial.minute, length: initial.length },
  );
  const change = (part: Partial<EventContent>) =>
    onChange({ ...draft, ...part });
  const { allDay, repeat } = draft;
  // An all-day event is said to end on its last day, not at the midnight after.
  const lastDay = allDay ? dayMinutes : 0;
  // The series decides whether a repeat fits its first event, so it's left out.
  const valid = eventContent.safeParse({ ...draft, repeat: null });
  const until = repeat?.until ?? null;
  return {
    change,
    end: place(endOf(draft) - lastDay),
    problem:
      draft.length <= 0
        ? "The end must be after the start."
        : draft.length > 366 * dayMinutes
          ? "An event can last up to a year."
          : null,
    /** What to save, or null while something is missing or wrong. */
    content: valid.success ? { ...valid.data, repeat } : null,
    setAllDay(on: boolean) {
      if (!on) return change({ allDay: false, ...times });
      setTimes({ minute: draft.minute, length: draft.length });
      change({
        allDay: true,
        minute: 0,
        length: Math.max(daysCovered(draft), 1) * dayMinutes,
      });
    },
    /** Both take minutes since 1970. */
    setStart: (point: number) => change(place(point)),
    setEnd: (point: number) =>
      change({ length: point + lastDay - startOf(draft) }),
    every: repeat?.every ?? never,
    setEvery: (every: RepeatRule | typeof never) =>
      change({
        repeat:
          every === never
            ? null
            : { until, skipped: repeat?.skipped ?? [], every },
      }),
    until,
    /** The first day to end on. An unchanged end moves along with the event. */
    untilFrom: until === initial.repeat?.until ? undefined : draft.day,
    setUntil: (until: string | null) =>
      repeat && change({ repeat: { ...repeat, until } }),
  };
}
