import {
  dragged,
  pressedSpan,
  type Drag,
  type Spot,
} from "@newfront/data/event-drag";
import { newOccurrence, type Occurrence } from "@newfront/data/events";
import { useEffect, useRef, useState } from "react";
import type { GestureResponderEvent, ViewInstance } from "react-native";

/** Where a finger is on the screen. */
export type Finger = { x: number; y: number };
type Surface = {
  /** The event under a finger, with the distance down to its lower edge if that is close. */
  find: (finger: Finger) => { item: Occurrence; edge?: number } | null;
  /** The time under a finger. A given `step` keeps to the part that uses it. */
  locate: (finger: Finger, step?: number) => Spot;
  onTap: (finger: Finger) => void;
  /** Scrolls when a drag nears an edge, and says whether it did. */
  scroll?: (finger: Finger) => boolean;
};
type Touch = {
  started: Finger;
  last: Finger;
  timer: ReturnType<typeof setTimeout>;
  /** Set once the finger was held, so that it moves events instead of the page. */
  drag: Drag | null;
  /** From the finger down to the edge being dragged. */
  edge: number;
  moved: boolean;
  /** What the event was last drawn as. */
  shown: string;
};

const holdTime = 350;
const at = ({ nativeEvent }: GestureResponderEvent): Finger => ({
  x: nativeEvent.pageX,
  y: nativeEvent.pageY,
});

/**
 * Tap, hold and drag an empty spot to create, and hold and drag an event to move
 * it or change its end, for any grid of time. A finger that isn't held still first
 * scrolls. The handlers belong on an empty view under what the grid draws, which
 * stays in place however the events move.
 */
export function useGridGestures({
  disabled,
  onPreview,
  onDrop,
}: {
  disabled: boolean;
  onPreview: (item: Occurrence | null) => void;
  onDrop: (item: Occurrence) => void;
}) {
  const touch = useRef<Touch>(null);
  const [dragging, setDragging] = useState(false);
  useEffect(() => () => clearTimeout(touch.current?.timer), []);

  function end() {
    clearTimeout(touch.current?.timer);
    touch.current = null;
    setDragging(false);
  }
  function surface({ find, locate, onTap, scroll }: Surface) {
    /** Creating and resizing stay in the part of the grid they began in. */
    const outcome = ({ drag, last, edge }: Touch) =>
      dragged(
        drag!,
        locate(
          { x: last.x, y: last.y + edge },
          drag!.kind === "move" ? undefined : drag!.from.step,
        ),
      );
    /** Draws the event again only once it has moved by a step. */
    function preview(current: Touch) {
      const item = outcome(current);
      const span = JSON.stringify(item.content);
      if (span !== current.shown) onPreview(item);
      current.shown = span;
    }
    /** Keeps scrolling while the finger rests near an edge. */
    function follow(current: Touch) {
      if (touch.current !== current) return;
      if (current.moved && scroll!(current.last)) preview(current);
      requestAnimationFrame(() => follow(current));
    }
    function hold(current: Touch) {
      const hit = find(current.started);
      const from = locate(current.started);
      current.edge = hit?.edge ?? 0;
      current.drag = {
        kind: !hit ? "create" : hit.edge === undefined ? "move" : "resize",
        item: hit?.item ?? null,
        from,
      };
      setDragging(true);
      onPreview(hit?.item ?? newOccurrence(pressedSpan(from)));
      if (scroll) follow(current);
    }
    return {
      onStartShouldSetResponder: () => !disabled,
      onResponderTerminationRequest: () => !touch.current?.drag,
      onResponderGrant(e: GestureResponderEvent) {
        const finger = at(e);
        const current: Touch = {
          started: finger,
          last: finger,
          timer: setTimeout(() => hold(current), holdTime),
          drag: null,
          edge: 0,
          moved: false,
          shown: "",
        };
        touch.current = current;
      },
      onResponderMove(e: GestureResponderEvent) {
        const current = touch.current;
        if (!current) return;
        current.last = at(e);
        const { started, last } = current;
        if (!current.moved) {
          if (Math.hypot(last.x - started.x, last.y - started.y) < 8) return;
          // Moving before the hold is no tap either.
          if (!current.drag) return end();
          current.moved = true;
        }
        preview(current);
      },
      onResponderRelease() {
        const current = touch.current;
        end();
        if (!current) return;
        if (current.moved) return onDrop(outcome(current));
        if (current.drag) onPreview(null);
        onTap(current.started);
      },
      onResponderTerminate() {
        if (touch.current?.drag) onPreview(null);
        end();
      },
    };
  }
  return { surface, dragging };
}
export type GridSurface = ReturnType<typeof useGridGestures>["surface"];

/** Lets assistive technology press what is drawn over a grid and can't be touched. */
export const pressedAloud = (label: string, press: () => void) => ({
  accessible: true,
  accessibilityRole: "button" as const,
  accessibilityLabel: label,
  accessibilityActions: [{ name: "activate" }],
  onAccessibilityAction: press,
});

/** Follows where a view is on the screen, wherever it has moved to. */
export function useBox() {
  const ref = useRef<ViewInstance>(null);
  const box = useRef({ left: 0, top: 0, width: 0, height: 0 });
  function read() {
    ref.current?.measure((_x, _y, width, height, left, top) => {
      box.current = { left, top, width, height };
    });
    return box.current;
  }
  return [ref, read] as const;
}
