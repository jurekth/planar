import {
  cancelScheduledNotificationAsync,
  dismissNotificationAsync,
  getAllScheduledNotificationsAsync,
  getPresentedNotificationsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
} from "expo-notifications";
import { makeChannel } from "../../lib/channel";

/**
 * Has the phone announce the timer's phases while the app is out of view. In view
 * the system shows none of them, as the app announces them itself.
 */

/** Tells them from anything else the app plans. */
const prefix = "timer-";
export type Notice = { at: number; notice: string };

/** Asks to show notices, unless that was settled before. */
export const allowNotices = () => requestPermissionsAsync();

async function plan(notices: Notice[]) {
  for (const { identifier } of await getAllScheduledNotificationsAsync())
    if (identifier.startsWith(prefix))
      await cancelScheduledNotificationAsync(identifier);
  for (const { request } of await getPresentedNotificationsAsync())
    if (request.identifier.startsWith(prefix))
      await dismissNotificationAsync(request.identifier);
  if (!notices.length) return;
  const channelId = await makeChannel("timer", "Timer");
  for (const { at, notice } of notices)
    await scheduleNotificationAsync({
      identifier: prefix + at,
      content: { title: notice },
      trigger: { type: SchedulableTriggerInputTypes.DATE, date: at, channelId },
    });
}

let work = Promise.resolve();
/** Makes these the only notices, and takes away those shown. One call at a time. */
export function planNotices(notices: Notice[]) {
  work = work
    .then(() => plan(notices))
    .catch((error: unknown) => console.warn("Couldn’t plan notices", error));
}
