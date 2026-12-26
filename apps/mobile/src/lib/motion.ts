import Storage from "expo-sqlite/kv-store";
import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

const key = "planar-reduced-motion";
let chosen = Storage.getItemSync(key) === "true";
let system = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
const followSystem = (reduced: boolean) => {
  system = reduced;
  tell();
};
void AccessibilityInfo.isReduceMotionEnabled().then(followSystem);
AccessibilityInfo.addEventListener("reduceMotionChanged", followSystem);

const useStored = (read: () => boolean) =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, read);
/** Whether things should appear in place instead of moving there. */
export const useReducedMotion = () => useStored(() => chosen || system);
/** The app's own setting, apart from the system's. */
export const useMotionChoice = () => useStored(() => chosen);
export function reduceMotion(reduced: boolean) {
  chosen = reduced;
  Storage.setItemSync(key, String(reduced));
  tell();
}
