import { useDayLinks, type DayScreen } from "@newfront/data/day-links";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "../lib/navigation";
import { Button, Chip } from "./controls";
import { gutter } from "./screen";
import { Text } from "./text";

/** What the other screens hold for a day, each opening on that day. */
export function DayLinks({ day, from }: { day: string; from: DayScreen }) {
  const { open } = useNavigation();
  const { pending, links, failed, retry } = useDayLinks(day, from);
  // Keeps its place while loading, so stepping through days doesn't move the page.
  if (!pending && !links.length && !failed) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.row}
      contentContainerStyle={styles.links}
    >
      {!pending &&
        links.map(({ to, icon, label, names }) => (
          <Chip
            key={to}
            icon={icon}
            label={label}
            accessibilityLabel={[label, ...(names ?? [])].join(", ")}
            // Todos are one list, whatever the day.
            onPress={() => open(to, to === "/todo" ? {} : { day })}
          />
        ))}
      {failed && (
        <View style={styles.failed}>
          <Text size="mini" tone="danger">
            Couldn’t load everything from this day.
          </Text>
          <Button
            size="small"
            variant="secondary"
            label="Try again"
            onPress={retry}
          />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Runs from edge to edge, past what the screen keeps free.
  row: { flexGrow: 0, minHeight: 34, marginHorizontal: -gutter },
  links: { alignItems: "center", gap: 8, paddingHorizontal: gutter },
  failed: { flexDirection: "row", alignItems: "center", gap: 8 },
});
