import type { Reminder } from "@newfront/data/notifications";
import { place } from "@newfront/domain";
import {
  cancelScheduledNotificationAsync,
  clearLastNotificationResponse,
  dismissNotificationAsync,
  getAllScheduledNotificationsAsync,
  getPermissionsAsync,
  getPresentedNotificationsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  useLastNotificationResponse,
  type NotificationPermissionsStatus,
} from "expo-notifications";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, LogBox } from "react-native";
import { makeChannel } from "../../lib/channel";

/**
 * Notifications the phone shows by itself while the app is closed. While it is
 * open the system shows none of them, as the bell and its messages do.
 */

// Expo Go warns that it can't receive pushes, which aren't used here.
LogBox.ignoreLogs([/expo-notifications/]);

/** Tells them from anything else the app plans. */
const prefix = "reminder:";

/** A point in wall-clock minutes since 1970, where the phone is now. */
function momentOf(at: number) {
  const { day, minute } = place(at);
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year!, month! - 1, date, 0, minute).getTime();
}

async function plan(reminders: Reminder[], unread: Set<string>) {
  const channelId = await makeChannel("reminders", "Reminders");
  const planned = new Map(
    (await getAllScheduledNotificationsAsync())
      .filter(({ identifier }) => identifier.startsWith(prefix))
      .map(({ identifier, content }) => [identifier, content]),
  );
  for (const { at, title, detail, ...tapped } of reminders) {
    const identifier = prefix + tapped.key;
    const date = momentOf(at);
    const before = planned.get(identifier);
    planned.delete(identifier);
    if (
      before?.title === title &&
      before.body === detail &&
      before.data?.date === date
    )
      continue;
    // One with the same identifier is replaced.
    await scheduleNotificationAsync({
      identifier,
      content: { title, body: detail, data: { ...tapped, date } },
      trigger: { type: SchedulableTriggerInputTypes.DATE, date, channelId },
    });
  }
  for (const identifier of planned.keys())
    await cancelScheduledNotificationAsync(identifier);
  for (const { request } of await getPresentedNotificationsAsync())
    if (
      request.identifier.startsWith(prefix) &&
      !unread.has(request.identifier.slice(prefix.length))
    )
      await dismissNotificationAsync(request.identifier);
}

let work = Promise.resolve();
/**
 * Makes these the only reminders to come, and takes away those shown earlier
 * that aren't unread anymore. One call at a time, so the latest one counts.
 */
export function planReminders(reminders: Reminder[], unread: string[]) {
  work = work
    .then(() => plan(reminders, new Set(unread)))
    .catch((error: unknown) => console.warn("Couldn’t plan reminders", error));
}

/** Whether the phone may show reminders, and how to let it. */
export function useReminderPermission() {
  const [status, setStatus] = useState<NotificationPermissionsStatus>();
  /** When the app was last out of view. */
  const away = useRef({ from: Infinity, to: Infinity });
  useEffect(() => {
    const check = () => void getPermissionsAsync().then(setStatus);
    check();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "background")
        away.current = { from: Date.now(), to: Infinity };
      if (state !== "active") return;
      away.current.to = Date.now();
      // It can be changed in the system's settings meanwhile.
      check();
    });
    return () => listener.remove();
  }, []);
  const granted = !!status?.granted;
  return {
    granted,
    /** Known to be off. */
    off: !!status && !granted,
    async turnOn() {
      if (status?.canAskAgain) setStatus(await requestPermissionsAsync());
      else await Linking.openSettings();
    },
    /** Whether the phone showed what was due at `at` while the app was out of view. */
    shown: (at: number) => {
      const moment = momentOf(at);
      return granted && moment > away.current.from && moment <= away.current.to;
    },
  };
}

/** The reminder the app was opened with, until it is dealt with. */
export function useTappedReminder() {
  const request = useLastNotificationResponse()?.notification.request;
  return {
    tapped: request?.identifier.startsWith(prefix)
      ? (request.content.data as Pick<Reminder, "key" | "until" | "target">)
      : null,
    forget: useCallback(() => clearLastNotificationResponse(), []),
  };
}
