import { isRunningInExpoGo } from "expo";
import {
  AndroidImportance,
  setNotificationChannelAsync,
} from "expo-notifications";

/**
 * Makes a channel, under which the system's settings list its notifications, and
 * gives its ID. Expo Go can't make any (expo/expo#53907) and uses its own instead.
 */
export async function makeChannel(id: string, name: string) {
  if (isRunningInExpoGo()) return undefined;
  await setNotificationChannelAsync(id, {
    name,
    importance: AndroidImportance.HIGH,
  });
  return id;
}
