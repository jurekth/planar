import { amountsFor, settle, type Cell } from "@newfront/data/activity";
import { dayNote, namedDay } from "@newfront/data/days";
import { stepFor } from "@newfront/domain";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Amount } from "../../components/amount";
import { Button, Segmented } from "../../components/controls";
import { Sheet } from "../../components/sheet";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { AddAmount, Rating } from "./entry-value";

/** One habit on one day. Everything but a typed amount saves at once. */
export function EntrySheet({
  cell,
  recent,
  onSave: write,
  onClose,
}: {
  cell: Cell;
  /** The latest earlier amount. */
  recent: number | undefined;
  onSave: (value: number | null) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { day, item } = cell;
  const saved = day.values[item.id];
  const [draft, setDraft] = useState(saved);
  const changed = draft !== undefined && settle(draft) !== (saved ?? null);
  const onSave = (value: number | null) => {
    write(value);
    onClose();
  };
  const shared = {
    title: item.name,
    aside: dayNote(day.key, namedDay),
    onClose,
  };
  const clear = saved !== undefined && (
    <Button label="Clear" variant="plain" onPress={() => onSave(null)} />
  );
  if (item.kind === "answer")
    return (
      <Sheet {...shared}>
        <Segmented
          label={item.name}
          value={saved ? "yes" : "no"}
          onChange={(answer) => onSave(answer === "yes" ? 1 : null)}
          options={[
            { value: "no", label: "No" },
            { value: "yes", label: "Yes" },
          ]}
        />
      </Sheet>
    );
  if (item.kind === "rating")
    return (
      <Sheet {...shared}>
        <Rating large cell={cell} onSave={onSave} />
        {clear}
      </Sheet>
    );
  const time = item.kind === "time";
  const { max, amounts } = amountsFor(cell, recent);
  if (max === 0)
    return (
      <Sheet {...shared}>
        <Text tone="muted">
          All 24 hours are logged. Shorten another duration to free up time.
        </Text>
      </Sheet>
    );
  const save = () => {
    if (changed) onSave(settle(draft));
  };
  const full = item.full!;
  return (
    <Sheet
      {...shared}
      footer={
        <View style={styles.row}>
          {clear}
          <View style={styles.fill}>
            <Button label="Save" disabled={!changed} onPress={save} />
          </View>
        </View>
      }
    >
      <Amount
        label={time ? "Duration" : "Amount"}
        unit={item.unit}
        time={time}
        value={draft}
        onChange={setDraft}
        reach={Math.min(max, full)}
        step={time ? (full < 60 ? 1 : 5) : stepFor(full, false)}
        max={max}
        color={theme.hues[item.color]}
        onSubmit={save}
      />
      <View style={styles.common}>
        {amounts.map((amount) => (
          <AddAmount
            key={amount}
            cell={cell}
            amount={amount}
            max={max}
            onSave={onSave}
          />
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  common: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
});
