import type { Target } from "@newfront/data/destinations";
import { useSearch } from "@newfront/data/search";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View, type TextInputInstance } from "react-native";
import { Field, Problem } from "../../components/controls";
import { OptionRow, Sheet } from "../../components/sheet";
import { Text } from "../../components/text";
import { useRoutes } from "../../lib/navigation";
import { useTheme } from "../../lib/theme";

export function SearchSheet({ onClose }: { onClose: () => void }) {
  const { muted } = useTheme();
  const { open } = useRoutes().actions;
  const [query, setQuery] = useState("");
  const { groups, problem } = useSearch(query);
  const field = useRef<TextInputInstance>(null);
  useEffect(() => {
    // Android only raises the keyboard once the sheet's window has appeared.
    const timer = setTimeout(() => field.current?.focus(), 150);
    return () => clearTimeout(timer);
  }, []);
  function show({ to, ...about }: Target) {
    onClose();
    open(to, about);
  }
  return (
    <Sheet
      tall
      title={
        <Field
          ref={field}
          accessibilityLabel="Search"
          placeholder="Search…"
          autoCorrect={false}
          returnKeyType="go"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => {
            const first = groups[0]?.items[0];
            if (first) show(first.target);
          }}
        />
      }
      onClose={onClose}
    >
      {problem && <Problem>{problem}</Problem>}
      {!groups.length && (
        <Text tone="muted" align="center">
          No results
        </Text>
      )}
      {groups.map(({ title, items }) => (
        <View key={title} style={styles.group}>
          <Text
            accessibilityRole="header"
            size="mini"
            weight="medium"
            tone="muted"
            style={styles.title}
          >
            {title}
          </Text>
          {items.map(({ id, label, detail, icon, target }) => (
            <OptionRow
              key={id}
              label={label}
              note={detail}
              icon={icon}
              color={muted}
              onPress={() => show(target)}
            />
          ))}
        </View>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: { marginHorizontal: -20 },
  title: { paddingHorizontal: 20, paddingBottom: 4 },
});
