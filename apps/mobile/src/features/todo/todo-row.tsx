import { dayLabel, todayKey } from "@newfront/data/days";
import { repeatLabels } from "@newfront/data/events";
import { urgencyLabels } from "@newfront/data/todo-sorting";
import {
  placeName,
  type placeOf,
  type Todo,
  type TodoContent,
} from "@newfront/domain";
import { FileIcon, RepeatIcon } from "@newfront/ui/components/icons";
import { Pressable, StyleSheet, View } from "react-native";
import { Checkbox } from "../../components/controls";
import { Icon } from "../../components/icon";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { useUrgencyLook } from "./urgency";

export function TodoRow({
  todo: { content },
  day,
  place,
  onChange,
  onOpen,
}: {
  todo: Todo;
  /** The day to show beside it. */
  day: string | null;
  /** The project to name under it. */
  place: ReturnType<typeof placeOf>;
  onChange: (part: Partial<TodoContent>) => void;
  onOpen: () => void;
}) {
  const theme = useTheme();
  const look = useUrgencyLook();
  const { title, notes, subtodos, repeat } = content;
  const done = !!content.done;
  const urgency = done ? null : content.urgency;
  const repeats = done ? null : repeat;
  const mark = urgency && look(urgency);
  return (
    <View>
      <View style={styles.row}>
        <Checkbox
          label={`Complete ${title}`}
          checked={done}
          onChange={(checked) =>
            onChange({ done: checked ? todayKey() : null })
          }
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[
            `Edit ${title}`,
            ...(day ? [dayLabel(day)] : []),
            ...(urgency ? [urgencyLabels[urgency]] : []),
            ...(notes ? ["Has notes"] : []),
            ...(repeats ? [repeatLabels[repeats.every]] : []),
            ...(place ? [placeName(place)] : []),
          ].join(", ")}
          onPress={onOpen}
          style={({ pressed }) => [
            styles.open,
            pressed && { backgroundColor: theme.pressed },
          ]}
        >
          <View style={styles.text}>
            <View style={styles.name}>
              <Text
                tone={done ? "muted" : "foreground"}
                style={[styles.shrink, done && styles.done]}
              >
                {title}
              </Text>
              {mark && <Icon of={mark.icon} size={14} color={mark.color} />}
              {notes !== "" && (
                <Icon of={FileIcon} size={14} color={theme.muted} />
              )}
              {repeats && (
                <Icon of={RepeatIcon} size={14} color={theme.muted} />
              )}
            </View>
            {place && (
              <Text size="mini" tone="muted">
                {placeName(place)}
              </Text>
            )}
          </View>
          {day && (
            <Text size="mini" tone="muted">
              {dayLabel(day)}
            </Text>
          )}
        </Pressable>
      </View>
      {subtodos.map((part) => {
        const toggle = () =>
          onChange({
            subtodos: subtodos.map((other) =>
              other.id === part.id ? { ...other, done: !part.done } : other,
            ),
          });
        return (
          <View key={part.id} style={styles.subtodo}>
            <Checkbox
              label={part.title}
              checked={part.done}
              onChange={toggle}
            />
            {/* The box already speaks for it. */}
            <Pressable
              accessible={false}
              onPress={toggle}
              style={styles.subtodoTitle}
            >
              <Text
                tone={part.done ? "muted" : "foreground"}
                style={part.done && styles.done}
              >
                {part.title}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 4 },
  open: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
    marginRight: -8,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  text: { flex: 1 },
  name: { flexDirection: "row", alignItems: "center", gap: 8 },
  done: { textDecorationLine: "line-through" },
  // Subtodos start under the title they belong to.
  subtodo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 34,
  },
  subtodoTitle: { flex: 1, justifyContent: "center", minHeight: 42 },
});
