import { fullDate } from "@newfront/data/days";
import type { Day } from "@newfront/data/activity";
import { display, level, type Activity } from "@newfront/domain";
import { memo, useEffect, useRef, type ReactElement } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  useColorScheme,
  View,
  type FlatListInstance,
} from "react-native";
import { Text } from "../../components/text";
import { faded, strengths, useTheme } from "../../lib/theme";

/** Large enough to hit. */
export const cellSize = 40;

/** Gets what a square stands for, and whether it was held rather than tapped. */
export type PressSquare = (
  day: string,
  id: Activity["id"],
  held: boolean,
) => void;

type SquareProps = {
  day: Day;
  item: Activity;
  /** The one to fill in, which is outlined until something is recorded. */
  latest?: boolean;
  /** Shows the day of the month, where no heading does. */
  numbered?: boolean;
  /** Has to stay the same function. */
  onPress: PressSquare;
};
/** One habit on one day. Only a change of its own value draws it again. */
export const Square = memo(
  function Square({ day, item, latest, numbered, onPress }: SquareProps) {
    const theme = useTheme();
    const dark = useColorScheme() === "dark";
    const value = day.values[item.id];
    const shade = level(item, value);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[
          fullDate.format(day.date),
          item.name,
          display(item, value),
        ].join(" · ")}
        onPress={() => onPress(day.key, item.id, false)}
        onLongPress={() => onPress(day.key, item.id, true)}
        style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
      >
        <View
          style={[
            styles.square,
            {
              backgroundColor: shade
                ? faded(theme.hues[item.color], strengths[shade]!)
                : latest
                  ? "transparent"
                  : theme.control,
            },
            latest && !shade && { borderWidth: 1.5, borderColor: theme.handle },
          ]}
        >
          {numbered && (
            <Text
              size="micro"
              color={
                shade >= (dark ? 3 : 4)
                  ? theme.background
                  : shade
                    ? theme.foreground
                    : theme.muted
              }
            >
              {day.date.getDate()}
            </Text>
          )}
        </View>
      </Pressable>
    );
  },
  (a, b) =>
    a.day.key === b.day.key &&
    a.day.values[a.item.id] === b.day.values[b.item.id] &&
    a.item === b.item &&
    a.latest === b.latest,
);

/** Columns that scroll sideways, opening on the latest at the right. */
export function HeatColumns<Column>({
  columns,
  keyOf,
  through,
  children,
}: {
  /** The latest first. */
  columns: Column[];
  keyOf: (column: Column) => string;
  /** The latest day, which comes back into view when it changes. */
  through: string;
  children: (column: Column) => ReactElement;
}) {
  const list = useRef<FlatListInstance>(null);
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [through]);
  return (
    <FlatList
      ref={list}
      horizontal
      inverted
      showsHorizontalScrollIndicator={false}
      data={columns}
      keyExtractor={keyOf}
      renderItem={({ item }) => children(item)}
      getItemLayout={(_, index) => ({
        length: cellSize,
        offset: cellSize * index,
        index,
      })}
      initialNumToRender={9}
      windowSize={5}
      style={styles.columns}
    />
  );
}

const styles = StyleSheet.create({
  cell: { width: cellSize, height: cellSize, padding: 2 },
  square: {
    flex: 1,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.6 },
  columns: { flex: 1 },
});
