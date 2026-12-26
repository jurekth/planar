import { dayDate, namedDay } from "@newfront/data/days";
import {
  eventLabel,
  eventTitle,
  listedTime,
  type Occurrence,
} from "@newfront/data/events";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "../../components/controls";
import { Sheet } from "../../components/sheet";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { TodoMark } from "./event-bar";

/** All events of a day, which a month has too little room to spell out. */
export function DayList({
  day,
  items,
  onOpen,
  onDay,
  onCreate,
  onClose,
}: {
  day: string;
  items: Occurrence[];
  onOpen: (item: Occurrence) => void;
  onDay: (day: string) => void;
  onCreate: (day: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  /** Leaves the list for something else. */
  const go = (run: () => void) => () => {
    onClose();
    run();
  };
  return (
    <Sheet
      title={namedDay.format(dayDate(day))}
      onClose={onClose}
      footer={
        <View style={styles.actions}>
          <View style={styles.fill}>
            <Button
              variant="secondary"
              label="Open day"
              onPress={go(() => onDay(day))}
            />
          </View>
          <View style={styles.fill}>
            <Button label="New event" onPress={go(() => onCreate(day))} />
          </View>
        </View>
      }
    >
      <View style={styles.list}>
        {items.map((item) => {
          const done = !!item.todo?.content.done;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityLabel={eventLabel(item)}
              onPress={go(() => onOpen(item))}
              android_ripple={{ color: theme.pressed, foreground: true }}
              style={styles.item}
            >
              <View style={styles.lead}>
                {item.todo ? (
                  <TodoMark done={done} color={theme.muted} size={16} />
                ) : (
                  <View
                    style={[
                      styles.color,
                      { backgroundColor: theme.hues[item.content.color] },
                    ]}
                  />
                )}
              </View>
              <Text
                size="body"
                numberOfLines={2}
                tone={done ? "muted" : "foreground"}
                style={[styles.fill, done && styles.done]}
              >
                {eventTitle(item)}
              </Text>
              <Text size="mini" tone="muted">
                {listedTime(item)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  actions: { flexDirection: "row", gap: 8 },
  list: { marginHorizontal: -20 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  lead: { width: 16, alignItems: "center" },
  color: { width: 4, height: 20, borderRadius: 2 },
  done: { textDecorationLine: "line-through" },
});
