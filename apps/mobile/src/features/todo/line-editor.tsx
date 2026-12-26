import { useLines, type Line, type LineList } from "@newfront/data/lines";
import { CloseIcon, PlusIcon, TrashIcon } from "@newfront/ui/components/icons";
import { useRef, type ReactNode } from "react";
import { StyleSheet, View, type TextInputInstance } from "react-native";
import { Button, Field, IconButton } from "../../components/controls";
import { useTheme } from "../../lib/theme";

/** A list to type into: Enter starts the next line and Backspace removes a blank one. */
export function LineEditor<T extends Line>({
  maxLength,
  isDone,
  before,
  after,
  ...list
}: LineList<T> & {
  maxLength: number;
  isDone?: (line: T) => boolean;
  /** Stands before a line's title. */
  before?: (line: T, update: (part: Partial<T>) => void) => ReactNode;
  /** Stands under a line's title. */
  after?: (line: T, update: (part: Partial<T>) => void) => ReactNode;
}) {
  const theme = useTheme();
  const { noun, lines } = list;
  const { name, added, full, insert, update, remove } = useLines(list);
  const fields = useRef(new Map<string, TextInputInstance>());
  return (
    <View accessibilityLabel={`${name}s`} style={styles.lines}>
      {lines.map((line, index) => {
        const { id, title } = line;
        const change = (part: Partial<T>) => update(id, part);
        const done = isDone?.(line);
        return (
          <View key={id} style={styles.item}>
            <View style={styles.line}>
              {before?.(line, change)}
              <Field
                ref={(field) => {
                  if (field) fields.current.set(id, field);
                  return () => {
                    fields.current.delete(id);
                  };
                }}
                accessibilityLabel={`${name} ${index + 1}`}
                placeholder={name}
                maxLength={maxLength}
                autoFocus={id === added}
                submitBehavior="submit"
                returnKeyType="next"
                value={title}
                onChangeText={(title) => change({ title } as Partial<T>)}
                onSubmitEditing={() => {
                  if (title.trim()) insert(index + 1);
                }}
                onKeyPress={({ nativeEvent }) => {
                  if (nativeEvent.key !== "Backspace" || title) return;
                  const above = lines[index - 1];
                  if (above) fields.current.get(above.id)?.focus();
                  remove(id);
                }}
                style={[
                  styles.field,
                  done && {
                    color: theme.muted,
                    textDecorationLine: "line-through",
                  },
                ]}
              />
              <IconButton
                label={`Remove ${title || noun}`}
                // A cross would read as clearing what stands under the title.
                icon={after ? TrashIcon : CloseIcon}
                size={16}
                onPress={() => remove(id)}
              />
            </View>
            {after?.(line, change)}
          </View>
        );
      })}
      <View style={styles.add}>
        <Button
          size="small"
          variant="plain"
          icon={PlusIcon}
          label={`Add ${noun}`}
          disabled={full}
          onPress={() => insert(lines.length)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lines: { gap: 8 },
  item: { gap: 6 },
  line: { flexDirection: "row", alignItems: "center", gap: 10 },
  field: { flex: 1, minHeight: 44, paddingHorizontal: 12 },
  add: { alignItems: "flex-start", marginLeft: -12 },
});
