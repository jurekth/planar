import {
  historyPeriods,
  resultAmount,
  resultHistory,
  type HistoryPeriod,
  type Result,
} from "@newfront/data/clinical";
import { formatDay } from "@newfront/data/days";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "../../components/controls";
import { Select } from "../../components/pickers";
import { Sheet } from "../../components/sheet";
import { Text } from "../../components/text";
import { TrendChart } from "../../components/trend-chart";
import { useTheme } from "../../lib/theme";
import { Status } from "./range";

/** How many results are listed at a time. */
const batch = 30;

/** One test's trend, and its results to edit. */
export function HistorySheet({
  results,
  onClose,
  onEdit,
}: {
  results: Result[];
  onClose: () => void;
  onEdit: (result: Result) => void;
}) {
  const theme = useTheme();
  const [picked, pick] = useState<string>();
  const [period, setPeriod] = useState<HistoryPeriod>("all");
  const [listed, setListed] = useState(batch);
  const { shown, trend, marks } = resultHistory(results, period);
  return (
    <Sheet title={results[0]!.content.name} onClose={onClose}>
      <TrendChart
        {...trend}
        label="History"
        selected={picked}
        onSelect={pick}
        actions={
          results.length > 1 && (
            <Select
              label="Date range"
              value={period}
              onChange={(period) => {
                setPeriod(period);
                pick(undefined);
              }}
              options={historyPeriods}
            />
          )
        }
      />
      <View accessibilityLabel="Results" style={styles.list}>
        {shown.slice(0, listed).map((result) => {
          const selected = marks(result, picked);
          return (
            <Pressable
              key={result.id}
              accessibilityRole="button"
              accessibilityHint="Edits this result"
              accessibilityState={{ selected }}
              onPress={() => onEdit(result)}
              style={({ pressed }) => [
                styles.row,
                (pressed || selected) && {
                  backgroundColor: pressed ? theme.pressed : theme.control,
                },
              ]}
            >
              <View style={styles.fill}>
                <Text>{formatDay(result.day)}</Text>
                <Status content={result.content} />
              </View>
              <Text weight="semibold">
                {resultAmount(result.content.value, result.content.unit)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {shown.length > listed && (
        <Button
          size="small"
          variant="secondary"
          label="Show more"
          onPress={() => setListed(listed + batch)}
        />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { marginHorizontal: -10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
  },
});
