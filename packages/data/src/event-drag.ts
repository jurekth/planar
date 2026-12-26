import { dayMinutes, place, startOf, type EventSpan } from "@newfront/domain";
import { newOccurrence, type Occurrence } from "./events";

/** A point in time, with the minutes that a drag snaps to there. */
export type Spot = { point: number; step: number };
export type Drag = {
  kind: "create" | "move" | "resize";
  /** What is moved or resized. */
  item: Occurrence | null;
  from: Spot;
};

/** The event a drag has made or changed once it is at `to`. */
export function dragged({ kind, item, from }: Drag, to: Spot): Occurrence {
  const { step } = from;
  if (!item) {
    const snap = (point: number) => Math.floor(point / step) * step;
    const start = snap(Math.min(from.point, to.point));
    return newOccurrence({
      ...place(start),
      length: snap(Math.max(from.point, to.point)) + step - start,
      allDay: step === dayMinutes,
    });
  }
  const { content } = item;
  const start = startOf(content);
  const changed = (span: Partial<EventSpan>) => ({
    ...item,
    content: { ...content, ...span },
  });
  // A todo has a day but no time.
  if (item.todo)
    return changed(place(Math.floor(to.point / dayMinutes) * dayMinutes));
  if (kind === "resize")
    return changed({
      length: Math.max(Math.round(to.point / step) * step - start, step),
    });
  // Between the all-day row and the hours, an event changes its kind.
  if (to.step !== step && content.allDay)
    return changed({
      ...place(Math.floor(to.point / to.step) * to.step),
      length: 60,
      allDay: false,
    });
  if (to.step !== step && step !== dayMinutes)
    return changed({
      ...place(to.point),
      length: dayMinutes,
      allDay: true,
    });
  const unit = Math.max(step, to.step);
  return changed(
    place(start + Math.round((to.point - from.point) / unit) * unit),
  );
}

/** What pressing an empty spot adds: a whole day, or an hour from a half one. */
export function pressedSpan({ point, step }: Spot): EventSpan {
  const { day, minute } = place(point);
  if (step === dayMinutes)
    return { day, minute: 0, length: dayMinutes, allDay: true };
  const start = Math.floor(minute / 30) * 30;
  return {
    day,
    minute: start,
    length: Math.min(60, dayMinutes - start),
    allDay: false,
  };
}
