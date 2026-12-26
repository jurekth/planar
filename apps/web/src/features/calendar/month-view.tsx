import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { dayMinutes, place, dayNumber, type Todo } from "@newfront/domain";
import { dayDate, formatDay, namedDay, shortDate } from "@newfront/data/days";
import {
  eventTitle,
  fit,
  lanes,
  listed,
  listedTime,
  type Occurrence,
} from "@newfront/data/events";
import { Popover } from "@newfront/ui/components/primitives";
import { EventBar, TodoCheck } from "./event-bar";
import type { GridSurface } from "./use-grid-gestures";

/** Heights of a bar with its gap, and of the day number above the bars. */
const laneHeight = 22;
const dayHeight = 36;
/** Between weeks. */
const weekGap = 6;

export function MonthView({
  days,
  month,
  items,
  active,
  now,
  surface,
  onDay,
  onOpen,
  onCreate,
  onCheck,
}: {
  /** Whole weeks. */
  days: string[];
  /** The month in focus, as YYYY-MM. */
  month: string;
  items: Occurrence[];
  active: Occurrence | null;
  now: number;
  surface: GridSurface;
  onDay: (day: string) => void;
  onOpen: (item: Occurrence, element: HTMLElement) => void;
  onCreate: (day: string) => void;
  onCheck: (todo: Todo) => void;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const element = grid.current!;
    const measure = () => setHeight(element.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const weeks = Array.from({ length: days.length / 7 }, (_, i) =>
    days.slice(i * 7, i * 7 + 7),
  );
  const room = Math.max(
    1,
    Math.floor(
      ((height + weekGap) / weeks.length - weekGap - dayHeight) / laneHeight,
    ),
  );
  const today = place(now).day;
  const share = (value: number, start: number, size: number, count: number) =>
    Math.min(
      Math.max(Math.floor(((value - start) / size) * count), 0),
      count - 1,
    );
  return (
    <div className="calendar-month">
      <div className="calendar-weekdays" aria-hidden="true">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div
        ref={grid}
        className="calendar-weeks"
        {...surface({
          items,
          locate: ({ clientX, clientY }) => {
            const box = grid.current!.getBoundingClientRect();
            const week = share(clientY, box.top, box.height, weeks.length);
            const column = share(clientX, box.left, box.width, 7);
            return {
              point: dayNumber(weeks[week]![column]!) * dayMinutes,
              step: dayMinutes,
            };
          },
          onPress: ({ point }) => onCreate(place(point).day),
        })}
      >
        {weeks.map((week) => {
          const bars = lanes(items, week[0]!, 7);
          const { shown, more } = fit(bars, 7, room);
          return (
            <div key={week[0]} className="calendar-week">
              {week.map((day) => (
                <div
                  key={day}
                  className="calendar-cell"
                  data-outside={!day.startsWith(month) || undefined}
                >
                  <button
                    type="button"
                    className="calendar-date"
                    data-control
                    aria-label={formatDay(day)}
                    aria-current={day === today ? "date" : undefined}
                    onClick={() => onDay(day)}
                  >
                    {day.endsWith("-01") && day !== today
                      ? shortDate.format(dayDate(day))
                      : Number(day.slice(8))}
                  </button>
                </div>
              ))}
              <div className="calendar-lanes">
                {shown.map((bar) => (
                  <EventBar
                    key={bar.item.key}
                    bar={bar}
                    columns={week}
                    active={bar.item.key === active?.key}
                    now={now}
                    onCheck={onCheck}
                  />
                ))}
                {more.map(
                  (count, column) =>
                    count > 0 && (
                      <DayList
                        key={column}
                        day={week[column]!}
                        count={count}
                        items={bars
                          .filter((b) => b.from <= column && column <= b.to)
                          .map((bar) => bar.item)}
                        style={{ gridColumn: column + 1, gridRow: room }}
                        onOpen={onOpen}
                        onDay={onDay}
                        onCheck={onCheck}
                      />
                    ),
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
/** Counts the events that don't fit, and lists the whole day when pressed. */
function DayList({
  day,
  count,
  items,
  style,
  onOpen,
  onDay,
  onCheck,
}: {
  day: string;
  count: number;
  items: Occurrence[];
  style: CSSProperties;
  onOpen: (item: Occurrence, element: HTMLElement) => void;
  onDay: (day: string) => void;
  onCheck: (todo: Todo) => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        ref={trigger}
        className="calendar-more"
        data-control
        style={style}
        aria-label={`${count} more on ${formatDay(day)}`}
      >
        {count} more
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={4} collisionPadding={12}>
          <Popover.Popup className="day-list" data-control>
            <Popover.Title>
              <button type="button" onClick={() => onDay(day)}>
                {namedDay.format(dayDate(day))}
              </button>
            </Popover.Title>
            {listed(items).map((item) => (
              <div
                key={item.key}
                className="menu-item"
                data-color={item.content.color}
              >
                {item.todo ? (
                  <TodoCheck todo={item.todo} onCheck={onCheck} />
                ) : (
                  <i aria-hidden="true" />
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpen(item, trigger.current!);
                  }}
                >
                  <span>{eventTitle(item)}</span>
                  <time>{listedTime(item)}</time>
                </button>
              </div>
            ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
