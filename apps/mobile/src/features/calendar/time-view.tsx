import {
  dayMinutes,
  dayNumber,
  endOf,
  place,
  type EventSpan,
} from "@newfront/domain";
import { dayDate, formatDay } from "@newfront/data/days";
import { pressedSpan, type Spot } from "@newfront/data/event-drag";
import {
  blocks,
  brief,
  eventLabel,
  eventTitle,
  isBar,
  lanes,
  timeRange,
  type Block,
  type Occurrence,
} from "@newfront/data/events";
import { useLayoutEffect, useRef } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";
import { Refresh } from "../../components/screen";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { EventBar, useEventColors } from "./event-bar";
import {
  pressedAloud,
  useBox,
  type Finger,
  type GridSurface,
} from "./use-grid-gestures";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });
/** The height of an hour. */
const hour = 56;
const lanePadding = 4;
/** Lanes of all-day events in view before they scroll. The half one shows that they do. */
const lanesShown = 3.5;

const within = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), high);

/** Days side by side on a 24-hour scale, with all-day events above. */
export function TimeView({
  days,
  items,
  active,
  now,
  surface,
  dragging,
  onDay,
  onOpen,
  onCreate,
}: {
  days: string[];
  items: Occurrence[];
  active: Occurrence | null;
  now: number;
  surface: GridSurface;
  /** A finger moves an event, so nothing else may follow it. */
  dragging: boolean;
  onDay: (day: string) => void;
  onOpen: (item: Occurrence) => void;
  onCreate: (span: EventSpan) => void;
}) {
  const theme = useTheme();
  const week = days.length > 1;
  const gutter = week ? 40 : 52;
  const laneHeight = week ? 22 : 34;
  const { day: today, minute } = place(now);
  const scroller = useRef<ScrollViewInstance>(null);
  const scrolled = useRef(0);
  const lanesScrolled = useRef(0);
  const [hoursRef, hoursBox] = useBox();
  const [lanesRef, lanesBox] = useBox();
  const opening = useRef(days.includes(today) ? minute / 60 - 2 : 7);
  /** As far as the hours scroll. */
  const end = () => Math.max(24 * hour - hoursBox().height, 0);
  function scrollTo(y: number) {
    scrolled.current = within(y, 0, end());
    scroller.current?.scrollTo({ y: scrolled.current, animated: false });
  }
  // Opens on the hours that matter, then stays where it was scrolled to.
  const start = useRef(scrollTo);
  useLayoutEffect(() => start.current(opening.current * hour), []);

  const bars = lanes(
    items.filter((item) => isBar(item.content)),
    days[0]!,
    days.length,
  );
  const laneCount = Math.max(1, ...bars.map(({ lane }) => lane + 1));

  /** Where a finger is across the days, as a column and a share of its width. */
  function across({ x }: Finger) {
    const { left, width } = hoursBox();
    const share = (x - left - gutter) / Math.max(width - gutter, 1);
    const column = within(share, 0, 0.9999) * days.length;
    return [Math.floor(column), column % 1] as const;
  }
  /** A day in the all-day row, or a time below it. */
  function locate(finger: Finger, step?: number): Spot {
    const { top } = hoursBox();
    const midnight = dayNumber(days[across(finger)[0]]!) * dayMinutes;
    if (step ? step === dayMinutes : finger.y < top)
      return { point: midnight, step: dayMinutes };
    const minute = ((finger.y - top + scrolled.current) / hour) * 60;
    return { point: midnight + within(minute, 0, dayMinutes - 1), step: 15 };
  }
  function find(finger: Finger) {
    const [column, share] = across(finger);
    const { point, step } = locate(finger);
    if (step === dayMinutes) {
      const y = finger.y - lanesBox().top + lanesScrolled.current;
      const lane = Math.floor((y - lanePadding) / laneHeight);
      const bar = bars.find(
        (bar) => bar.lane === lane && bar.from <= column && column <= bar.to,
      );
      return bar ? { item: bar.item } : null;
    }
    const { day, minute } = place(point);
    // The last one is drawn on top.
    const block = blocks(items, day).findLast(
      ({ from, to, left, width }) =>
        from <= minute && minute < to && left <= share && share < left + width,
    );
    if (!block) return null;
    const { item, from, to, ends } = block;
    const edge = ((to - minute) / 60) * hour;
    const grip = Math.min(20, ((to - from) / 60) * hour * 0.35);
    return ends && edge <= grip ? { item, edge } : { item };
  }
  const handlers = surface({
    find,
    locate,
    onTap(finger) {
      const hit = find(finger);
      if (hit) onOpen(hit.item);
      else onCreate(pressedSpan(locate(finger)));
    },
    scroll({ y }) {
      const { top, height } = hoursBox();
      const near = 48;
      const speed =
        y > top + height - near ? 8 : y > top && y < top + near ? -8 : 0;
      const before = scrolled.current;
      if (speed) scrollTo(before + speed);
      return scrolled.current !== before;
    },
  });

  return (
    <View style={styles.fill}>
      <View style={[styles.head, { borderBottomColor: theme.border }]}>
        {week && (
          <View style={[styles.days, { paddingLeft: gutter }]}>
            {days.map((day) => (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityLabel={formatDay(day)}
                accessibilityState={{ selected: day === today }}
                onPress={() => onDay(day)}
                style={styles.day}
              >
                <Text size="micro" weight="medium" tone="muted">
                  {weekday.format(dayDate(day))}
                </Text>
                <View
                  style={[
                    styles.date,
                    day === today && { backgroundColor: theme.primary },
                  ]}
                >
                  <Text
                    weight="semibold"
                    tone={day === today ? "onPrimary" : "foreground"}
                  >
                    {Number(day.slice(8))}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
        <View style={styles.row}>
          <Text
            size="micro"
            tone="muted"
            maxFontSizeMultiplier={1.15}
            style={[
              styles.allDay,
              { width: gutter, lineHeight: laneHeight - 2 },
            ]}
          >
            All day
          </Text>
          <View
            ref={lanesRef}
            style={[
              styles.fill,
              {
                height:
                  Math.min(laneCount, lanesShown) * laneHeight +
                  2 * lanePadding,
              },
            ]}
          >
            <ScrollView
              scrollEnabled={!dragging}
              onScroll={({ nativeEvent }) => {
                lanesScrolled.current = nativeEvent.contentOffset.y;
              }}
            >
              <View
                style={{ height: laneCount * laneHeight + 2 * lanePadding }}
              >
                <View {...handlers} style={StyleSheet.absoluteFill} />
                <View pointerEvents="none" style={styles.lanes}>
                  {bars.map((bar) => (
                    <EventBar
                      key={bar.item.key}
                      bar={bar}
                      columns={days}
                      active={bar.item.key === active?.key}
                      now={now}
                      height={laneHeight}
                      small={week}
                      onOpen={onOpen}
                    />
                  ))}
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </View>
      <View ref={hoursRef} style={styles.fill}>
        <ScrollView
          ref={scroller}
          scrollEnabled={!dragging}
          onScroll={({ nativeEvent }) => {
            scrolled.current = nativeEvent.contentOffset.y;
          }}
          refreshControl={<Refresh enabled={!dragging} />}
        >
          <View style={styles.hours}>
            <View
              style={{ width: gutter }}
              importantForAccessibility="no-hide-descendants"
            >
              {Array.from({ length: 23 }, (_, i) => (
                <Text
                  key={i}
                  size="micro"
                  tone="muted"
                  maxFontSizeMultiplier={1.15}
                  numberOfLines={1}
                  style={[
                    styles.hour,
                    week && styles.smallText,
                    { top: (i + 1) * hour - 8 },
                  ]}
                >
                  {brief((i + 1) * 60)}
                </Text>
              ))}
            </View>
            <View style={styles.fill}>
              <View {...handlers} style={StyleSheet.absoluteFill} />
              <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, styles.row]}
              >
                {Array.from({ length: 23 }, (_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.line,
                      { top: (i + 1) * hour, backgroundColor: theme.border },
                    ]}
                  />
                ))}
                {days.map((day, i) => (
                  <View
                    key={day}
                    style={[
                      styles.column,
                      i > 0 && styles.divided,
                      { borderLeftColor: theme.border },
                    ]}
                  >
                    {blocks(items, day).map((block) => (
                      <TimeBlock
                        key={block.item.key}
                        block={block}
                        active={block.item.key === active?.key}
                        now={now}
                        small={week}
                        onOpen={onOpen}
                      />
                    ))}
                    {day === today && (
                      <View
                        style={[
                          styles.now,
                          {
                            top: (minute / 60) * hour - 1,
                            backgroundColor: theme.danger,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.nowDot,
                            { backgroundColor: theme.danger },
                          ]}
                        />
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

function TimeBlock({
  block: { item, from, to, left, width, ends },
  active,
  now,
  small,
  onOpen,
}: {
  block: Block;
  active: boolean;
  now: number;
  small: boolean;
  onOpen: (item: Occurrence) => void;
}) {
  const colors = useEventColors();
  const { content } = item;
  const { fill, text, mark } = colors(
    content.color,
    active,
    endOf(content) <= now,
  );
  const minutes = to - from;
  const height = (minutes / 60) * hour;
  const line = minutes < 45;
  const located = !small && minutes >= 75 && !!content.location;
  /** What is left for the title once the padding and other lines are taken off. */
  const room = small ? (height - 8) / 13 : (height - (located ? 44 : 28)) / 18;
  return (
    <View
      {...pressedAloud(eventLabel(item), () => onOpen(item))}
      style={[
        styles.block,
        {
          top: (from / 60) * hour,
          height,
          left: `${left * 100}%`,
          width: `${width * 100}%`,
        },
        active && styles.active,
      ]}
    >
      <View
        style={[
          styles.blockFill,
          small && styles.smallFill,
          !small && line && styles.lineFill,
          { backgroundColor: fill },
        ]}
      >
        <View
          style={[
            styles.mark,
            small && styles.smallMark,
            { backgroundColor: mark },
          ]}
        />
        <Text
          size="mini"
          weight="semibold"
          color={text}
          maxFontSizeMultiplier={1.15}
          numberOfLines={Math.max(1, Math.floor(room))}
          ellipsizeMode={small ? "clip" : "tail"}
          style={[small && styles.smallText, line && styles.shrink]}
        >
          {eventTitle(item)}
        </Text>
        {!small && (
          <Text
            size="micro"
            color={text}
            maxFontSizeMultiplier={1.15}
            numberOfLines={1}
          >
            {line ? brief(content.minute) : timeRange(content)}
          </Text>
        )}
        {located && (
          <Text
            size="micro"
            color={text}
            maxFontSizeMultiplier={1.15}
            numberOfLines={1}
          >
            {content.location}
          </Text>
        )}
        {ends && !line && (
          <View style={[styles.grip, { backgroundColor: text }]} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  row: { flexDirection: "row" },
  head: { borderBottomWidth: 1 },
  days: { flexDirection: "row", paddingBottom: 2 },
  day: { flex: 1, alignItems: "center", gap: 1, minHeight: 48 },
  date: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  allDay: {
    paddingTop: lanePadding,
    paddingRight: 4,
    textAlign: "right",
    fontSize: 11,
  },
  lanes: {
    position: "absolute",
    top: lanePadding,
    bottom: 0,
    left: 0,
    right: 0,
  },
  hours: { flexDirection: "row", height: 24 * hour },
  hour: { position: "absolute", right: 4 },
  smallText: { fontSize: 11, lineHeight: 13 },
  line: { position: "absolute", left: 0, right: 0, height: 1 },
  column: { flex: 1 },
  divided: { borderLeftWidth: 1 },
  now: { position: "absolute", left: 0, right: 0, height: 2 },
  nowDot: {
    position: "absolute",
    top: -3,
    left: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  // The gap around the fill keeps neighbours apart.
  block: { position: "absolute", padding: 1 },
  active: { zIndex: 1 },
  blockFill: {
    flex: 1,
    paddingVertical: 5,
    paddingLeft: 14,
    paddingRight: 8,
    borderRadius: 10,
    overflow: "hidden",
  },
  lineFill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 0,
    borderRadius: 8,
  },
  smallFill: {
    paddingVertical: 3,
    paddingLeft: 7,
    paddingRight: 1,
    borderRadius: 6,
  },
  mark: {
    position: "absolute",
    top: 5,
    bottom: 5,
    left: 5,
    width: 3,
    borderRadius: 2,
  },
  smallMark: { top: 3, bottom: 3, left: 3, width: 2 },
  grip: {
    position: "absolute",
    bottom: 3,
    alignSelf: "center",
    width: 18,
    height: 3,
    borderRadius: 2,
    opacity: 0.35,
  },
});
