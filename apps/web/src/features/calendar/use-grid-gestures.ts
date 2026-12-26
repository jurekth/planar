import {
  useEffect,
  useRef,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { dragged, type Drag, type Spot } from "@newfront/data/event-drag";
import type { Occurrence } from "@newfront/data/events";

type Pointer = { clientX: number; clientY: number };
type Surface = {
  items: Occurrence[];
  /** What is under the pointer. A given `step` keeps to the part that uses it. */
  locate: (pointer: Pointer, step?: number) => Spot;
  /** An empty spot was pressed. */
  onPress: (spot: Spot) => void;
  /** The mouse rests on an empty spot, or for null no longer does. */
  onHover?: (spot: Spot | null) => void;
  /** Scrolls when a drag nears an edge, and says whether it did. */
  scroll?: (pointer: Pointer) => boolean;
};
type Gesture = Drag & {
  started: Pointer;
  last: Pointer;
  moved: boolean;
};

/**
 * Press, drag to create, drag to move and drag an edge to resize, for any grid
 * of time. Touch scrolls instead of dragging, and taps work as presses.
 * Elements inside opt in with `data-occurrence` and `data-resize`, and controls
 * of their own opt out with `data-control`.
 */
export function useGridGestures({
  disabled,
  onOpen,
  onPreview,
  onDrop,
}: {
  disabled: boolean;
  onOpen: (item: Occurrence, element: HTMLElement) => void;
  onPreview: (item: Occurrence | null) => void;
  onDrop: (item: Occurrence) => void;
}) {
  const gesture = useRef<Gesture>(null);
  // The browser still sends a click after a drag.
  const released = useRef(false);
  const preview = useRef(onPreview);
  useEffect(() => {
    preview.current = onPreview;
  });
  useEffect(() => {
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !gesture.current?.moved) return;
      gesture.current = null;
      released.current = true;
      preview.current(null);
    };
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, []);
  return function surface({
    items,
    locate,
    onPress,
    onHover,
    scroll,
  }: Surface) {
    const find = (target: EventTarget) => {
      const element = (target as Element).closest<HTMLElement>(
        "[data-occurrence]",
      );
      const item = items.find((i) => i.key === element?.dataset.occurrence);
      return element && item ? { element, item } : null;
    };
    const control = (target: EventTarget) =>
      !!(target as Element).closest("[data-control]");
    /** Creating and resizing stay in the part of the grid they began in. */
    const outcome = (current: Gesture) =>
      dragged(
        current,
        locate(
          current.last,
          current.kind === "move" ? undefined : current.from.step,
        ),
      );
    /** Keeps scrolling while the pointer rests near an edge. */
    function follow(current: Gesture) {
      if (gesture.current !== current) return;
      if (scroll!(current.last)) onPreview(outcome(current));
      requestAnimationFrame(() => follow(current));
    }
    return {
      onPointerDown(e: ReactPointerEvent<HTMLElement>) {
        released.current = false;
        if (
          disabled ||
          e.button !== 0 ||
          e.pointerType === "touch" ||
          control(e.target)
        )
          return;
        const item = find(e.target)?.item ?? null;
        const pointer = { clientX: e.clientX, clientY: e.clientY };
        gesture.current = {
          kind: !item
            ? "create"
            : (e.target as Element).closest("[data-resize]")
              ? "resize"
              : "move",
          item,
          from: locate(pointer),
          started: pointer,
          last: pointer,
          moved: false,
        };
      },
      onPointerMove(e: ReactPointerEvent<HTMLElement>) {
        const current = gesture.current;
        if (!current) {
          const empty =
            !disabled &&
            e.pointerType === "mouse" &&
            !control(e.target) &&
            !find(e.target);
          onHover?.(empty ? locate(e) : null);
          return;
        }
        const { started } = current;
        current.last = { clientX: e.clientX, clientY: e.clientY };
        if (!current.moved) {
          if (
            Math.hypot(
              e.clientX - started.clientX,
              e.clientY - started.clientY,
            ) < 4
          )
            return;
          current.moved = true;
          onHover?.(null);
          e.currentTarget.setPointerCapture(e.pointerId);
          if (scroll) follow(current);
        }
        onPreview(outcome(current));
      },
      onPointerLeave() {
        onHover?.(null);
      },
      onPointerUp() {
        const current = gesture.current;
        gesture.current = null;
        if (!current?.moved) return;
        released.current = true;
        onDrop(outcome(current));
      },
      onPointerCancel() {
        if (gesture.current?.moved) onPreview(null);
        gesture.current = null;
      },
      onClick(e: MouseEvent<HTMLElement>) {
        // A click from the keyboard has no detail and never follows a drag.
        if (released.current && e.detail) {
          released.current = false;
          return;
        }
        if (disabled || control(e.target)) return;
        onHover?.(null);
        const found = find(e.target);
        if (found) onOpen(found.item, found.element);
        else onPress(locate(e));
      },
    };
  };
}
export type GridSurface = ReturnType<typeof useGridGestures>;
