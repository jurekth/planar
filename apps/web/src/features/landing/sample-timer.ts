import { useEffect, useState } from "react";

/** Local to the preview. Neither timer can start or log time in a workspace. */
export function useSampleTimer(initialSeconds: number) {
  const [seconds, setSeconds] = useState(initialSeconds);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setSeconds((left) => Math.max(0, left - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (!seconds) setRunning(false);
  }, [seconds]);

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return {
    seconds,
    timeLeft: `${mm}:${ss}`,
    running,
    toggle(duration: number) {
      if (!seconds) setSeconds(duration);
      setRunning(!running);
    },
    reset(duration: number) {
      setRunning(false);
      setSeconds(duration);
    },
    extend() {
      setSeconds((left) => left + 300);
    },
  };
}
