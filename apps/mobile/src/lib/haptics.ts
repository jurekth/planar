import { AndroidHaptics, performAndroidHapticsAsync } from "expo-haptics";

/** A touch that is felt adds to what is seen, so a phone without it loses nothing. */
const feel = (kind: AndroidHaptics) => () =>
  void performAndroidHapticsAsync(kind).catch(() => undefined);

/** Something else was chosen, or a value moved by a step. */
export const tick = feel(AndroidHaptics.Segment_Tick);
/** Something was done. */
export const done = feel(AndroidHaptics.Confirm);
/** Something was picked up, or let go far enough to count. */
export const grab = feel(AndroidHaptics.Gesture_Start);
