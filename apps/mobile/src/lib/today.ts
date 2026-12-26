import { todayKey } from "@newfront/data/days";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

/** Today's date. It is also checked on returning to the app. */
export function useToday() {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const check = () => setToday(todayKey());
    // A screen that was out of view can have missed midnight.
    check();
    const timer = setInterval(check, 30_000);
    const listener = AppState.addEventListener("change", check);
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, []);
  return today;
}
