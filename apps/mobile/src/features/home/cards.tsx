import { recentAmount, type Cell } from "@newfront/data/activity";
import { activityIcon } from "@newfront/data/activity-icon";
import { habitDays, shownHabits, upcoming } from "@newfront/data/dashboard";
import { dayDate } from "@newfront/data/days";
import { useTracker } from "@newfront/data/tracker";
import {
  display,
  level,
  measured,
  type Activity,
  type CalendarEvent,
} from "@newfront/domain";
import { ChevronRightIcon } from "@newfront/ui/components/icons";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button, Checkbox, Loading, Problem } from "../../components/controls";
import { Dot, soft } from "../../components/figures";
import { Icon, type IconSource } from "../../components/icon";
import { Panel } from "../../components/panel";
import { Heading, Text } from "../../components/text";
import { useNavigation, type Destination } from "../../lib/navigation";
import { useTheme } from "../../lib/theme";
import { EntrySheet } from "../habits/entry-sheet";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "narrow" });

/** Shows its children once there are any, and until then why there are none. */
export function Card({
  to,
  icon,
  title,
  aside,
  queries,
  children,
}: {
  to: Destination;
  icon: IconSource;
  title: string;
  aside?: string;
  /** What the children wait for. */
  queries: { isError: boolean; refetch: () => unknown }[];
  children?: ReactNode;
}) {
  const theme = useTheme();
  const { open } = useNavigation();
  return (
    <Panel style={styles.card}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={[title, aside].filter(Boolean).join(", ")}
        hitSlop={8}
        onPress={() => open(to)}
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}
      >
        <Icon of={icon} size={17} color={theme.foreground} />
        <Heading size="small">{title}</Heading>
        <Icon of={ChevronRightIcon} size={14} color={theme.muted} />
        {aside && (
          <Text size="mini" tone="muted" align="right" style={styles.fill}>
            {aside}
          </Text>
        )}
      </Pressable>
      {children ??
        (queries.some((query) => query.isError) ? (
          <View accessibilityLiveRegion="polite" style={styles.failed}>
            <Text tone="muted" style={styles.fill}>
              Couldn’t load this.
            </Text>
            <Button
              size="small"
              variant="secondary"
              label="Try again"
              onPress={() =>
                queries.forEach((query) => query.isError && query.refetch())
              }
            />
          </View>
        ) : (
          <Loading label={`Loading ${title.toLowerCase()}`} />
        ))}
    </Panel>
  );
}

/** Counts the rows a list leaves to its screen. */
export function More({ to, count }: { to: Destination; count: number }) {
  const { open } = useNavigation();
  return (
    count > 0 && (
      <View style={styles.more}>
        <Button
          size="small"
          variant="plain"
          label={`${count} more`}
          onPress={() => open(to)}
        />
      </View>
    )
  );
}

/** What is on now and what comes in the next seven days. */
export function Upcoming({
  events,
  now,
}: {
  events: CalendarEvent[];
  now: number;
}) {
  const theme = useTheme();
  const { open } = useNavigation();
  const { days, more } = upcoming(events, now);
  if (!days.length)
    return <Text tone="muted">No events in the next 7 days</Text>;
  return (
    <>
      {days.map(({ day, title, opens, items }) => (
        <View key={day} style={styles.day}>
          <Text size="mini" weight="medium" tone="muted">
            {title}
          </Text>
          {!items.length && <Text tone="muted">Nothing planned</Text>}
          {items.map(({ key, content, current, time }) => {
            const hue = theme.hues[content.color];
            return (
              <Pressable
                key={key}
                accessibilityRole="link"
                accessibilityLabel={[
                  content.title,
                  content.location,
                  current && "now",
                  time,
                ]
                  .filter(Boolean)
                  .join(", ")}
                onPress={() => open("/calendar", { day: opens })}
                style={({ pressed }) => [
                  styles.row,
                  pressed && { backgroundColor: theme.control },
                ]}
              >
                <View style={[styles.stripe, { backgroundColor: hue }]} />
                <View style={styles.fill}>
                  <Text weight="medium" numberOfLines={1}>
                    {content.title}
                  </Text>
                  {!!content.location && (
                    <Text size="mini" tone="muted" numberOfLines={1}>
                      {content.location}
                    </Text>
                  )}
                </View>
                {current && (
                  <View style={[styles.now, { backgroundColor: soft(hue) }]}>
                    <Text size="micro" weight="medium" color={hue}>
                      Now
                    </Text>
                  </View>
                )}
                <Text size="mini" tone="muted">
                  {time}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <More to="/calendar" count={more} />
    </>
  );
}

/** As many of the last days as fit beside a habit's name. */
const daysShown = 7;
/** Every habit's last days, with today's entry to make or change. */
export function Habits({ today }: { today: string }) {
  const { open } = useNavigation();
  const tracker = useTracker(today, habitDays);
  const { items, entryProblem } = tracker;
  const [logging, setLogging] = useState<Activity["id"]>();
  if (!items.length)
    return (
      <View style={styles.start}>
        <Text tone="muted">No habits yet</Text>
        <Button
          size="small"
          variant="secondary"
          label="Choose habits"
          onPress={() => open("/habits")}
        />
      </View>
    );
  const days = tracker.days.slice(0, daysShown).toReversed();
  const day = tracker.days[0]!;
  const save = (item: Activity, value: number | null) =>
    tracker.saveEntry({ day, item }, value, measured(item.kind));
  const item = items.find(({ id }) => id === logging);
  const cell: Cell | undefined = item && { day, item };
  return (
    <View>
      {entryProblem && <Problem>{entryProblem}</Problem>}
      <View
        importantForAccessibility="no-hide-descendants"
        style={[styles.habit, styles.weekdays]}
      >
        <View style={styles.dots}>
          <View style={styles.fill} />
          {days.map(({ key }) => (
            <Text
              key={key}
              size="micro"
              align="center"
              weight={key === today ? "semibold" : "normal"}
              tone={key === today ? "foreground" : "muted"}
              style={styles.weekday}
            >
              {weekday.format(dayDate(key))}
            </Text>
          ))}
        </View>
        <Text size="micro" tone="muted" align="right" style={styles.today}>
          Today
        </Text>
      </View>
      {items.slice(0, shownHabits).map((item) => (
        <HabitRow
          key={item.id}
          item={item}
          values={days.map(({ values }) => values[item.id])}
          onOpen={() => open("/habits", { item: item.id })}
          onAnswer={(done) => save(item, done ? 1 : null)}
          onLog={() => setLogging(item.id)}
        />
      ))}
      <More to="/habits" count={items.length - shownHabits} />
      {cell && (
        <EntrySheet
          cell={cell}
          recent={recentAmount(tracker.days, cell)}
          onSave={(value) => save(cell.item, value)}
          onClose={() => setLogging(undefined)}
        />
      )}
    </View>
  );
}
function HabitRow({
  item,
  values,
  onOpen,
  onAnswer,
  onLog,
}: {
  item: Activity;
  /** Oldest first, ending with today's. */
  values: (number | undefined)[];
  onOpen: () => void;
  onAnswer: (done: boolean) => void;
  onLog: () => void;
}) {
  const theme = useTheme();
  const hue = theme.hues[item.color];
  const value = values.at(-1);
  return (
    <View style={styles.habit}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={item.name}
        onPress={onOpen}
        style={({ pressed }) => [styles.dots, pressed && styles.pressed]}
      >
        <Icon of={activityIcon(item)} size={17} color={hue} />
        <Text numberOfLines={1} style={styles.name}>
          {item.name}
        </Text>
        {values.map((value, i) => (
          <Dot key={i} level={level(item, value)} color={hue} />
        ))}
      </Pressable>
      {item.kind === "answer" ? (
        <View style={[styles.today, styles.answer]}>
          <Checkbox
            label={`${item.name} today`}
            checked={!!value}
            color={hue}
            onChange={onAnswer}
          />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            value === undefined
              ? `${item.name}, no entry today`
              : `${item.name}, ${display(item, value)} today`
          }
          onPress={onLog}
          style={({ pressed }) => [
            styles.today,
            styles.answer,
            pressed && styles.pressed,
          ]}
        >
          <Text
            size="mini"
            weight="medium"
            align="right"
            numberOfLines={1}
            tone={value === undefined ? "muted" : "foreground"}
          >
            {value === undefined ? "—" : display(item, value)}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.6 },
  card: { flexGrow: 0 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 24,
  },
  failed: { flexDirection: "row", alignItems: "center", gap: 12 },
  more: { alignItems: "flex-start", marginLeft: -12, marginBottom: -8 },
  start: { alignItems: "flex-start", gap: 12 },
  day: { gap: 4 },
  /** The fill reaches past the text, which stays on the panel's edge. */
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
    marginHorizontal: -8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  stripe: { alignSelf: "stretch", width: 4, borderRadius: 2 },
  now: { paddingHorizontal: 8, paddingVertical: 1, borderRadius: 8 },
  habit: { flexDirection: "row", alignItems: "center", minHeight: 42 },
  weekdays: { minHeight: 22 },
  dots: {
    flex: 1,
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  name: { flex: 1, paddingLeft: 4 },
  weekday: { width: 18 },
  today: { width: 66 },
  answer: {
    alignSelf: "stretch",
    alignItems: "flex-end",
    justifyContent: "center",
  },
});
