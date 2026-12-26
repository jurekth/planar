import { todayKey } from "./days";
import { dayMinutes, dayNumber } from "@newfront/domain";
import { focusManager } from "@tanstack/react-query";
import { useEffect, useState } from "react";

/** The current time in wall-clock minutes since 1970, kept up to date. */
export function useNow() {
  const read = () => {
    const date = new Date();
    return (
      dayNumber(todayKey()) * dayMinutes +
      date.getHours() * 60 +
      date.getMinutes()
    );
  };
  const [now, setNow] = useState(read);
  useEffect(() => {
    const update = () => setNow(read());
    // What was hidden meanwhile starts with the current time.
    update();
    const timer = setInterval(update, 10_000);
    // Timers stand still while the app is out of view.
    const stopWatching = focusManager.subscribe(update);
    return () => {
      clearInterval(timer);
      stopWatching();
    };
  }, []);
  return now;
}
