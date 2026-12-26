import type { ItemColor } from "@newfront/domain";
import {
  eventLabel,
  eventTitle,
  isPast,
  runsOver,
  type Bar,
  type Occurrence,
} from "@newfront/data/events";
import { CheckIcon } from "@newfront/ui/components/icons";
import { StyleSheet, View } from "react-native";
import { Icon } from "../../components/icon";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { pressedAloud } from "./use-grid-gestures";

/** One opaque color out of two, so that the lines of a grid don't show through. */
const mix = (color: string, base: string, share: number) =>
  "#" +
  [1, 3, 5]
    .map((i) => {
      const part = (hex: string) => parseInt(hex.slice(i, i + 2), 16);
      return Math.round(part(color) * share + part(base) * (1 - share))
        .toString(16)
        .padStart(2, "0");
    })
    .join("");

/** The colors of an event, which stands out while it is written and steps back once over. */
export function useEventColors() {
  const theme = useTheme();
  return (color: ItemColor, active: boolean, past: boolean) => {
    const hue = theme.hues[color];
    if (active)
      return { fill: hue, text: theme.background, mark: theme.background };
    return past
      ? {
          fill: mix(hue, theme.background, 0.09),
          text: mix(hue, theme.muted, 0.25),
          mark: mix(hue, theme.background, 0.5),
        }
      : {
          // Grey weighs more than a tint of the same strength.
          fill: mix(hue, theme.background, color === "gray" ? 0.12 : 0.16),
          text: mix(hue, theme.foreground, 0.45),
          mark: hue,
        };
  };
}

export function TodoMark({
  done,
  color,
  size = 14,
}: {
  done: boolean;
  color: string;
  size?: number;
}) {
  return (
    <View
      style={[
        styles.mark,
        {
          width: size,
          height: size,
          borderRadius: size * 0.3,
          borderColor: color,
        },
      ]}
    >
      {done && <Icon of={CheckIcon} size={size - 3} color={color} />}
    </View>
  );
}

/** An event on a row of days. */
export function EventBar({
  bar,
  columns,
  active,
  now,
  height,
  small = false,
  onOpen,
}: {
  bar: Bar;
  columns: string[];
  active: boolean;
  now: number;
  /** Of its lane, which includes the gap to the next one. */
  height: number;
  /** For columns of a week. */
  small?: boolean;
  onOpen: (item: Occurrence) => void;
}) {
  const theme = useTheme();
  const colors = useEventColors();
  const { item, from, to, lane } = bar;
  const over = runsOver(bar, columns);
  const past = isPast(item, now);
  const { fill, text } = colors(item.content.color, active, past);
  // Todos are a mark and text, so whole days stand out.
  const color =
    item.todo && !active ? (past ? theme.muted : theme.foreground) : text;
  return (
    <View
      {...pressedAloud(eventLabel(item), () => onOpen(item))}
      style={[
        styles.bar,
        small && styles.small,
        {
          top: lane * height,
          height: height - 2,
          left: `${(from * 100) / columns.length}%`,
          width: `${((to - from + 1) * 100) / columns.length}%`,
        },
      ]}
    >
      <View
        style={[
          styles.fill,
          small && styles.smallFill,
          { borderRadius: small ? 5 : 8 },
          (!item.todo || active) && { backgroundColor: fill },
          over.before && styles.before,
          over.after && styles.after,
        ]}
      >
        {item.todo && (
          <TodoMark
            done={!!item.todo.content.done}
            color={active ? color : theme.muted}
            size={small ? 9 : 14}
          />
        )}
        <Text
          numberOfLines={1}
          ellipsizeMode={small ? "clip" : "tail"}
          maxFontSizeMultiplier={1.15}
          size="mini"
          weight="medium"
          color={color}
          style={[
            styles.title,
            small && styles.smallTitle,
            !!item.todo?.content.done && styles.done,
          ]}
        >
          {eventTitle(item)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  bar: { position: "absolute", paddingHorizontal: 3 },
  small: { paddingHorizontal: 1 },
  fill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    overflow: "hidden",
  },
  smallFill: { gap: 3, paddingHorizontal: 4 },
  before: {
    marginLeft: -3,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
  },
  after: {
    marginRight: -3,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
  },
  title: { flex: 1 },
  smallTitle: { fontSize: 11, lineHeight: 14 },
  done: { textDecorationLine: "line-through" },
});
