import { minutesPerDay } from "@newfront/domain";

const wrap = (minute: number) =>
  ((minute % minutesPerDay) + minutesPerDay) % minutesPerDay;
const twoDigits = (n: number) => String(n).padStart(2, "0");

/** What the clock face sets. A turn of the hand covers `count` of them. */
export const clockParts = {
  hour: {
    label: "Hour",
    count: 12,
    /** How far apart the numbers on the face are. */
    every: 1,
    of: (time: number) => Math.floor(time / 60) % 12,
    set: (time: number, hour: number) =>
      time - (Math.floor(time / 60) % 12) * 60 + hour * 60,
    text: (hour: number) => String(hour || 12),
    /** An arrow key's step. */
    move: (time: number, by: number) => wrap(time + by * 60),
  },
  minute: {
    label: "Minute",
    count: 60,
    every: 5,
    of: (time: number) => time % 60,
    set: (time: number, minute: number) => time - (time % 60) + minute,
    text: twoDigits,
    move: (time: number, by: number) => wrap(time + by),
  },
} as const;
export type ClockPart = keyof typeof clockParts;

/** What a turn of the hand by `turned`, from 0 to 1, sets, in steps of `step`. */
export function pointedAt(
  part: ClockPart,
  time: number,
  turned: number,
  step: number,
) {
  const { count, set } = clockParts[part];
  return set(time, (Math.round((turned * count) / step) * step) % count);
}
/** How far round a place is from twelve, from 0 to 1. Both sides start at the center. */
export const turnOf = (right: number, down: number) =>
  (Math.atan2(right, -down) / (2 * Math.PI) + 1) % 1;
