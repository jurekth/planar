import { z } from "zod";

/** A day of heart rate is kept in parts this many minutes long. */
export const heartPartMinutes = 5;
export const heartParts = 1440 / heartPartMinutes;

/** Anything outside is a sensor glitch. */
export const beatsPerMinute = z.number().min(20).max(250);
/** The lowest, average and highest beats per minute of one part. */
export const heartPart = z.tuple([
  beatsPerMinute,
  beatsPerMinute,
  beatsPerMinute,
]);
export type HeartPart = z.infer<typeof heartPart>;
/** Heart rate through one day. */
export const heartDay = z.object({
  day: z.iso.date(),
  /** Every part from midnight on. Null where nothing was recorded. */
  parts: z.array(heartPart.nullable()).length(heartParts),
});
export type HeartDay = z.infer<typeof heartDay>;
