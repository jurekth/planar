import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import {
  dayMinutes,
  endOf,
  place,
  dayNumber,
  startOf,
  type EventSpan,
  type Todo,
} from "@newfront/domain";
import { dayDate, formatDay } from "@newfront/data/days";
import { pressedSpan } from "@newfront/data/event-drag";
import {
  blocks,
  brief,
  eventLabel,
  eventTitle,
  isBar,
  lanes,
  spansOver,
  timeRange,
  type Occurrence,
} from "@newfront/data/events";
import { clock } from "@newfront/data/vitals";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  PlusIcon,
} from "@newfront/ui/components/icons";
import { ScrollArea } from "@newfront/ui/components/scroll-area";
import { EventBar } from "./event-bar";
import type { GridSurface } from "./use-grid-gestures";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });
/** Closer to the current time than this, an hour's label would overlap it. */
const labelMinutes = 18;
const share = (value: number, start: number, size: number) =>
  Math.min(Math.max((value - start) / size, 0), 1);

/** The part of the day in sight, in minutes since midnight. */
function useVisibleHours(
  scroller: RefObject<HTMLDivElement | null>,
  head: RefObject<HTMLDivElement | null>,
  columns: RefObject<HTMLDivElement | null>,
) {
  const [visible, setVisible] = useState({ from: 0, to: dayMinutes });
  const scale = () => columns.current!.clientHeight / dayMinutes;
  // The head stays on top of what is scrolled, so it doesn't move the start.
  const measure = () => ({
    from: scroller.current!.scrollTop / scale(),
    room:
      (scroller.current!.clientHeight - head.current!.clientHeight) / scale(),
  });
  const update = useRef(() => {
    // Where titles stay in sight while their event scrolls by.
    scroller.current!.style.setProperty(
      "--head",
      `${head.current!.offsetHeight}px`,
    );
    const { from, room } = measure();
    // In steps, so that scrolling rarely draws the view again.
    const next = {
      from: Math.round(from / 5) * 5,
      to: Math.round((from + room) / 5) * 5,
    };
    setVisible((now) =>
      now.from === next.from && now.to === next.to ? now : next,
    );
  });
  useLayoutEffect(() => {
    const element = scroller.current!;
    const refresh = update.current;
    const observer = new ResizeObserver(refresh);
    observer.observe(element);
    observer.observe(head.current!);
    element.addEventListener("scroll", refresh, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", refresh);
    };
  }, [scroller, head]);
  return {
    ...visible,
    measure,
    /** Puts a time at the top. */
    scrollTo(minute: number) {
      scroller.current!.scrollTop = minute * scale();
    },
  };
}

/** Days side by side on a 24-hour scale, with all-day events above. */
export function TimeView({
  days,
  items,
  active,
  now,
  surface,
  onDay,
  onCreate,
  onCheck,
}: {
  days: string[];
  items: Occurrence[];
  active: Occurrence | null;
  now: number;
  surface: GridSurface;
  onDay: (day: string) => void;
  onCreate: (span: EventSpan) => void;
  onCheck: (todo: Todo) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const columns = useRef<HTMLDivElement>(null);
  const { day: today, minute } = place(now);
  const showsNow = days.includes(today);
  /** Where the event starts that pressing the empty spot under the mouse adds. */
  const [slot, setSlot] = useState<number | null>(null);
  const view = useVisibleHours(scroller, head, columns);
  const timed = items.filter(
    ({ content }) => !isBar(content) && days.includes(content.day),
  );
  // Opens before the first event, or around the current time where that would
  // be out of sight. Then it stays where it was scrolled to.
  const scrollToStart = useRef(() => {
    const { room } = view.measure();
    const start =
      Math.min(8 * 60, ...timed.map(({ content }) => content.minute)) - 75;
    const hidden = minute < start || minute > start + room - 60;
    view.scrollTo(showsNow && hidden ? minute - room / 3 : start);
  });
  useLayoutEffect(() => scrollToStart.current(), []);
  /** Events out of sight, so that a day doesn't seem to be over or empty. */
  const earlier = timed.filter(
    ({ content }) => content.minute + content.length <= view.from,
  );
  const later = timed.filter(({ content }) => content.minute >= view.to);
  const bars = lanes(
    items.filter((item) => isBar(item.content)),
    days[0]!,
    days.length,
  );
  /** What the pointer is over: a day in the all-day row, or a time below it. */
  function locate(
    { clientX, clientY }: { clientX: number; clientY: number },
    step?: number,
  ) {
    const box = columns.current!.getBoundingClientRect();
    const column = Math.min(
      Math.floor(share(clientX, box.left, box.width) * days.length),
      days.length - 1,
    );
    const midnight = dayNumber(days[column]!) * dayMinutes;
    const above = clientY < head.current!.getBoundingClientRect().bottom;
    if (step ? step === dayMinutes : above)
      return { point: midnight, step: dayMinutes };
    const minute = share(clientY, box.top, box.height) * dayMinutes;
    return { point: midnight + Math.min(minute, dayMinutes - 1), step: 15 };
  }
  function scroll({ clientY }: { clientY: number }) {
    const element = scroller.current!;
    const top = head.current!.getBoundingClientRect().bottom;
    const { bottom } = element.getBoundingClientRect();
    const edge = 36;
    const speed =
      clientY > bottom - edge
        ? 8
        : clientY > top && clientY < top + edge
          ? -8
          : 0;
    const before = element.scrollTop;
    element.scrollTop += speed;
    return element.scrollTop !== before;
  }
  return (
    <ScrollArea
      viewportRef={scroller}
      className="panel calendar-time"
      data-days={days.length}
      style={{ "--days": days.length } as CSSProperties}
    >
      <div
        {...surface({
          items,
          locate,
          scroll,
          onPress: (spot) => onCreate(pressedSpan(spot)),
          onHover: (spot) =>
            setSlot(
              spot && spot.step !== dayMinutes
                ? startOf(pressedSpan(spot))
                : null,
            ),
        })}
      >
        <div ref={head} className="calendar-time-head">
          {days.length > 1 && (
            <div className="calendar-time-days" data-control>
              {days.map((day) => (
                <button
                  key={day}
                  type="button"
                  aria-label={formatDay(day)}
                  aria-current={day === today ? "date" : undefined}
                  onClick={() => onDay(day)}
                >
                  {weekday.format(dayDate(day))}
                  <span>{Number(day.slice(8))}</span>
                </button>
              ))}
            </div>
          )}
          <div className="calendar-all-day">
            <span className="calendar-gutter" data-control>
              All day
            </span>
            <div className="calendar-lanes">
              {bars.map((bar) => (
                <EventBar
                  key={bar.item.key}
                  bar={bar}
                  columns={days}
                  active={bar.item.key === active?.key}
                  now={now}
                  onCheck={onCheck}
                />
              ))}
            </div>
          </div>
          {earlier.length > 0 && (
            <button
              type="button"
              className="ui-pill calendar-beyond"
              data-control
              aria-label={`Show ${earlier.length} earlier`}
              onClick={() =>
                view.scrollTo(
                  Math.max(...earlier.map(({ content }) => content.minute)) -
                    30,
                )
              }
            >
              <ArrowUpIcon />
              {earlier.length} <span>earlier</span>
            </button>
          )}
        </div>
        <div className="calendar-hours">
          <div className="calendar-gutter" data-control aria-hidden="true">
            {Array.from({ length: 23 }, (_, i) => (
              <span
                key={i}
                hidden={
                  showsNow && Math.abs((i + 1) * 60 - minute) < labelMinutes
                }
                style={{ top: `${((i + 1) * 100) / 24}%` }}
              >
                {brief((i + 1) * 60)}
              </span>
            ))}
            {showsNow && (
              // The hours beside it say whether it is AM or PM.
              <span data-now style={{ top: `${(minute * 100) / dayMinutes}%` }}>
                {clock(minute).slice(0, -3)}
              </span>
            )}
          </div>
          <div ref={columns} className="calendar-columns">
            {showsNow && (
              <i
                className="calendar-now"
                style={{ top: `${(minute * 100) / dayMinutes}%` }}
              />
            )}
            {days.map((day) => (
              <div
                key={day}
                className="calendar-column"
                data-today={day === today || undefined}
                data-spanned={spansOver(items, day).length > 0 || undefined}
              >
                {spansOver(items, day).map(({ key, content }) => (
                  <i
                    key={key}
                    className="calendar-span"
                    data-color={content.color}
                    data-past={endOf(content) <= now || undefined}
                    data-starts={content.day === day || undefined}
                  />
                ))}
                {slot !== null && place(slot).day === day && (
                  <Slot span={pressedSpan({ point: slot, step: 15 })} />
                )}
                {blocks(items, day).map((block) => (
                  <TimeBlock
                    key={block.item.key}
                    block={block}
                    active={block.item.key === active?.key}
                    wide={days.length === 1}
                    now={now}
                  />
                ))}
                {day === today && (
                  <i
                    className="calendar-now-today"
                    style={{ top: `${(minute * 100) / dayMinutes}%` }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
        {later.length > 0 && (
          <div className="calendar-later">
            <button
              type="button"
              className="ui-pill calendar-beyond"
              data-control
              aria-label={`Show ${later.length} later`}
              onClick={() =>
                view.scrollTo(
                  Math.min(...later.map(({ content }) => content.minute)) -
                    view.measure().room / 2,
                )
              }
            >
              <ArrowDownIcon />
              {later.length} <span>later</span>
            </button>
          </div>
        )}
      </div>
    </ScrollArea>
  );
}
/** The time that pressing here adds. */
const Slot = ({ span }: { span: EventSpan }) => (
  <i
    className="calendar-slot"
    aria-hidden="true"
    style={{
      top: `${(span.minute * 100) / dayMinutes}%`,
      height: `${(span.length * 100) / dayMinutes}%`,
    }}
  >
    <PlusIcon size={14} />
    {timeRange(span)}
  </i>
);

function TimeBlock({
  block: { item, from, to, left, width, starts, ends },
  active,
  wide,
  now,
}: {
  block: ReturnType<typeof blocks>[number];
  active: boolean;
  /** One day has room for all details, even beside a short event's title. */
  wide: boolean;
  now: number;
}) {
  const { content } = item;
  const minutes = to - from;
  const tall = minutes >= 75;
  /** Beside another event, only its start fits. */
  const narrow = width < 0.6;
  return (
    <button
      type="button"
      className="calendar-block"
      data-occurrence={item.key}
      data-color={content.color}
      data-active={active || undefined}
      data-past={endOf(content) <= now || undefined}
      data-before={!starts || undefined}
      data-after={!ends || undefined}
      data-size={minutes < 45 ? "line" : !tall ? "short" : undefined}
      aria-label={eventLabel(item)}
      title={eventLabel(item)}
      style={{
        top: `${(from * 100) / dayMinutes}%`,
        height: `${(minutes * 100) / dayMinutes}%`,
        left: `${left * 100}%`,
        width: `${width * 100}%`,
      }}
    >
      <span className="calendar-block-text">
        <strong>{eventTitle(item)}</strong>
        <time>
          {!wide && (narrow || (minutes < 45 && !active))
            ? brief(content.minute)
            : timeRange(content)}
        </time>
        {content.location && (tall || wide) && (
          <small>{content.location}</small>
        )}
        {content.notes && tall && wide && (
          <span className="calendar-block-notes">{content.notes}</span>
        )}
      </span>
      {ends && <i data-resize aria-hidden="true" />}
    </button>
  );
}
