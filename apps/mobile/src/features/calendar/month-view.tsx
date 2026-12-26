import { dayMinutes, dayNumber, place } from "@newfront/domain";
import { dayDate, formatDay, shortDate } from "@newfront/data/days";
import { fit, lanes, listed, type Occurrence } from "@newfront/data/events";
import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Refresh } from "../../components/screen";
import { Text } from "../../components/text";
import { faded, useTheme } from "../../lib/theme";
import { DayList } from "./day-list";
import { EventBar } from "./event-bar";
import {
  pressedAloud,
  useBox,
  type Finger,
  type GridSurface,
} from "./use-grid-gestures";

/** Heights of a bar with its gap, and of the day number above the bars. */
const laneHeight = 19;
const dayHeight = 28;
/** Between weeks. */
const weekGap = 3;
const shortestWeek = 84;
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * A tile for each day, with the events of a week laid over its seven. The events are
 * smaller than a fingertip, so tapping a day lists them. Holding one drags it.
 */
export function MonthView({
  days,
  month,
  items,
  active,
  now,
  surface,
  dragging,
  onDay,
  onOpen,
  onCreate,
}: {
  /** Whole weeks. */
  days: string[];
  /** The month in focus, as YYYY-MM. */
  month: string;
  items: Occurrence[];
  active: Occurrence | null;
  now: number;
  surface: GridSurface;
  /** A finger moves an event, so nothing else may follow it. */
  dragging: boolean;
  onDay: (day: string) => void;
  onOpen: (item: Occurrence) => void;
  onCreate: (day: string) => void;
}) {
  const theme = useTheme();
  const [height, setHeight] = useState(0);
  const [listedDay, setListedDay] = useState<string>();
  const scrolled = useRef(0);
  const [gridRef, gridBox] = useBox();
  const today = place(now).day;
  const count = days.length / 7;
  const weekHeight = Math.max(
    shortestWeek,
    (height - (count - 1) * weekGap) / count,
  );
  const room = Math.max(1, Math.floor((weekHeight - dayHeight) / laneHeight));
  const weeks = Array.from({ length: count }, (_, i) => {
    const columns = days.slice(i * 7, i * 7 + 7);
    const bars = lanes(items, columns[0]!, 7);
    return { columns, bars, ...fit(bars, 7, room) };
  });
  const eventsOn = (day: string) => {
    const { columns, bars } = weeks.find(({ columns }) =>
      columns.includes(day),
    )!;
    const column = columns.indexOf(day);
    return listed(
      bars
        .filter(({ from, to }) => from <= column && column <= to)
        .map(({ item }) => item),
    );
  };

  /** Where a finger is: a week, one of its days, and how far down that is. */
  function under({ x, y }: Finger) {
    const { left, top, width } = gridBox();
    const share = (value: number, size: number, count: number) =>
      Math.min(Math.max(Math.floor((value / size) * count), 0), count - 1);
    const down = y - top + scrolled.current;
    const full = weekHeight + weekGap;
    const week = share(down, full * count, count);
    return {
      week: weeks[week]!,
      column: share(x - left, Math.max(width, 1), 7),
      down: down - week * full,
    };
  }
  function dayUnder(finger: Finger) {
    const { week, column } = under(finger);
    return week.columns[column]!;
  }
  const handlers = surface({
    find(finger) {
      const { week, column, down } = under(finger);
      const lane = Math.floor((down - dayHeight) / laneHeight);
      const bar = week.shown.find(
        (bar) => bar.lane === lane && bar.from <= column && column <= bar.to,
      );
      return bar ? { item: bar.item } : null;
    },
    locate: (finger) => ({
      point: dayNumber(dayUnder(finger)) * dayMinutes,
      step: dayMinutes,
    }),
    onTap(finger) {
      const day = dayUnder(finger);
      if (eventsOn(day).length) setListedDay(day);
      else onCreate(day);
    },
  });

  return (
    <View style={styles.month}>
      <View style={styles.row} importantForAccessibility="no-hide-descendants">
        {weekdays.map((name) => (
          <Text
            key={name}
            size="micro"
            weight="medium"
            tone="muted"
            align="center"
            style={styles.fill}
          >
            {name}
          </Text>
        ))}
      </View>
      <View
        ref={gridRef}
        style={styles.fill}
        onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
      >
        <ScrollView
          scrollEnabled={!dragging}
          onScroll={({ nativeEvent }) => {
            scrolled.current = nativeEvent.contentOffset.y;
          }}
          refreshControl={<Refresh enabled={!dragging} />}
          contentContainerStyle={styles.weeks}
        >
          {height > 0 &&
            weeks.map(({ columns, shown, more }) => (
              <View
                key={columns[0]}
                pointerEvents="none"
                style={[styles.row, { height: weekHeight }]}
              >
                {columns.map((day) => (
                  <View
                    key={day}
                    style={[
                      styles.cell,
                      // Only the month's own days have a tile, so its shape shows.
                      day.startsWith(month) && { backgroundColor: theme.card },
                    ]}
                  />
                ))}
                <View style={styles.lanes}>
                  {shown.map((bar) => (
                    <EventBar
                      key={bar.item.key}
                      small
                      bar={bar}
                      columns={columns}
                      active={bar.item.key === active?.key}
                      now={now}
                      height={laneHeight}
                      onOpen={onOpen}
                    />
                  ))}
                  {more.map(
                    (count, column) =>
                      count > 0 && (
                        <View
                          key={column}
                          {...pressedAloud(
                            `${count} more on ${formatDay(columns[column]!)}`,
                            () => setListedDay(columns[column]),
                          )}
                          style={[
                            styles.more,
                            {
                              top: (room - 1) * laneHeight,
                              left: `${(column * 100) / 7}%`,
                            },
                          ]}
                        >
                          <Text
                            weight="medium"
                            tone="muted"
                            numberOfLines={1}
                            maxFontSizeMultiplier={1.15}
                            style={styles.moreText}
                          >
                            {count} more
                          </Text>
                        </View>
                      ),
                  )}
                </View>
              </View>
            ))}
          <View {...handlers} style={StyleSheet.absoluteFill} />
          {height > 0 &&
            weeks.map(({ columns }, i) => (
              <View
                key={columns[0]}
                pointerEvents="box-none"
                style={[styles.dates, { top: i * (weekHeight + weekGap) }]}
              >
                {columns.map((day) => (
                  <Pressable
                    key={day}
                    accessibilityRole="button"
                    accessibilityLabel={formatDay(day)}
                    accessibilityState={{ selected: day === today }}
                    onPress={() => onDay(day)}
                    style={styles.dateArea}
                  >
                    <View
                      style={[
                        styles.date,
                        day === today && { backgroundColor: theme.primary },
                      ]}
                    >
                      <Text
                        size="micro"
                        weight="medium"
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.15}
                        color={
                          day === today
                            ? theme.onPrimary
                            : day.startsWith(month)
                              ? theme.foreground
                              : faded(theme.muted, 0.7)
                        }
                      >
                        {day.endsWith("-01") && day !== today
                          ? shortDate.format(dayDate(day))
                          : Number(day.slice(8))}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            ))}
        </ScrollView>
      </View>
      {listedDay && (
        <DayList
          day={listedDay}
          items={eventsOn(listedDay)}
          onOpen={onOpen}
          onDay={onDay}
          onCreate={onCreate}
          onClose={() => setListedDay(undefined)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  month: { flex: 1, gap: 4, paddingHorizontal: 6 },
  row: { flexDirection: "row" },
  weeks: { gap: weekGap },
  cell: { flex: 1, marginHorizontal: 1, borderRadius: 10 },
  lanes: {
    position: "absolute",
    top: dayHeight,
    bottom: 0,
    left: 0,
    right: 0,
  },
  more: {
    position: "absolute",
    width: `${100 / 7}%`,
    height: laneHeight - 2,
    paddingHorizontal: 5,
    justifyContent: "center",
  },
  moreText: { fontSize: 11, lineHeight: 14 },
  dates: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    height: dayHeight,
  },
  dateArea: { flex: 1, alignItems: "center", justifyContent: "center" },
  date: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 4,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
