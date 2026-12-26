import { useEffect, useRef, useState } from "react";
import { Animated, Easing } from "react-native";
import { useReducedMotion } from "../../lib/motion";

/** A shape as it is drawn at one moment. */
export type Piece = {
  width: number;
  height: number;
  /** Room below it. */
  lift: number;
  /** Clockwise from the top left. */
  corners: number[];
  /** Red, green, blue and opacity. */
  color: number[];
};
export type DrawnDay = { width: number; pieces: Piece[] };

const duration = 1100;
/** Each day follows the one before it. */
const stagger = 45;
const glide = Easing.bezier(0.32, 0.72, 0, 1);

const sunk = (piece: Piece): Piece => ({ ...piece, height: 0, lift: 0 });
const between = (from: number, to: number, share: number) =>
  from + (to - from) * share;
function reshaped(before: Piece, after: Piece, share: number): Piece {
  // What rises has its new look from the start, and what sinks keeps its old one.
  const from = before.height ? before : sunk(after);
  const to = after.height ? after : sunk(before);
  const mix = (a: number[], b: number[]) =>
    a.map((value, i) => between(value, b[i]!, share));
  return {
    width: between(from.width, to.width, share),
    height: between(from.height, to.height, share),
    lift: between(from.lift, to.lift, share),
    corners: mix(from.corners, to.corners),
    color: mix(from.color, to.color),
  };
}

/**
 * Turns the days drawn into those of a new target, unhurried and one day after
 * another. At first they rise from the ground. All shapes change in one render a
 * frame, which is cheaper than an animated value for each of their lengths.
 */
export function useMorph(target: DrawnDay[]) {
  const reduced = useReducedMotion();
  const [drawn, setDrawn] = useState(() =>
    target.map(({ width, pieces }) => ({ width, pieces: pieces.map(sunk) })),
  );
  const latest = useRef(drawn);
  useEffect(() => {
    if (reduced) {
      latest.current = target;
      return setDrawn(target);
    }
    const from = latest.current;
    const clock = new Animated.Value(0);
    clock.addListener(({ value }) => {
      latest.current = target.map((day, i) => {
        const time = (value - i * stagger) / duration;
        const share = glide(Math.min(1, Math.max(0, time)));
        return {
          width: between(from[i]!.width, day.width, share),
          pieces: day.pieces.map((piece, at) =>
            reshaped(from[i]!.pieces[at]!, piece, share),
          ),
        };
      });
      setDrawn(latest.current);
    });
    const total = duration + (target.length - 1) * stagger;
    const running = Animated.timing(clock, {
      toValue: total,
      duration: total,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    running.start();
    return () => {
      running.stop();
      clock.removeAllListeners();
    };
  }, [reduced, target]);
  return drawn;
}
