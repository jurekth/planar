import { activityIcon } from "@newfront/data/activity-icon";
import type { Activity } from "@newfront/domain";
import { useRef, useState } from "react";
import { PanResponder, StyleSheet, View } from "react-native";
import { Button } from "../../components/controls";
import { Icon } from "../../components/icon";
import { Sheet } from "../../components/sheet";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";

const rowHeight = 56;
/** Puts the habits in another order by dragging their handles. */
export function ReorderSheet({
  items,
  onMove,
  onClose,
}: {
  items: Activity[];
  /** Gives a habit the place of another. */
  onMove: (id: string, target: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [drag, setDrag] = useState<{ from: number; dy: number } | null>(null);
  const placeOf = (from: number, dy: number) =>
    Math.min(items.length - 1, Math.max(0, from + Math.round(dy / rowHeight)));
  const to = drag ? placeOf(drag.from, drag.dy) : 0;
  /** How far a row makes way for the one being dragged. */
  function shift(i: number) {
    if (!drag) return 0;
    if (i === drag.from) return drag.dy;
    if (i > drag.from && i <= to) return -rowHeight;
    return i < drag.from && i >= to ? rowHeight : 0;
  }
  return (
    <Sheet
      title="Reorder habits"
      onClose={onClose}
      footer={<Button label="Done" onPress={onClose} />}
    >
      <View>
        {items.map((item, i) => (
          <View
            key={item.id}
            style={[
              styles.row,
              { transform: [{ translateY: shift(i) }] },
              drag?.from === i && [
                styles.dragged,
                { backgroundColor: theme.control },
              ],
            ]}
          >
            <Icon
              of={activityIcon(item)}
              size={18}
              color={theme.hues[item.color]}
            />
            <Text weight="medium" numberOfLines={1} style={styles.name}>
              {item.name}
            </Text>
            <Handle
              name={item.name}
              position={i + 1}
              onDrag={(dy) => setDrag({ from: i, dy })}
              onDrop={(dy) => {
                setDrag(null);
                onMove(item.id, items[placeOf(i, dy)]!.id);
              }}
              onCancel={() => setDrag(null)}
            />
          </View>
        ))}
      </View>
    </Sheet>
  );
}

function Handle({
  name,
  position,
  ...actions
}: {
  name: string;
  position: number;
  onDrag: (dy: number) => void;
  onDrop: (dy: number) => void;
  onCancel: () => void;
}) {
  const theme = useTheme();
  const act = useRef(actions);
  act.current = actions;
  const [responder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => act.current.onDrag(0),
      onPanResponderMove: (_, { dy }) => act.current.onDrag(dy),
      onPanResponderRelease: (_, { dy }) => act.current.onDrop(dy),
      onPanResponderTerminate: () => act.current.onCancel(),
      onPanResponderTerminationRequest: () => false,
    }),
  );
  return (
    <View
      {...responder.panHandlers}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`Position of ${name}`}
      accessibilityValue={{ text: String(position) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) =>
        actions.onDrop(
          nativeEvent.actionName === "increment" ? rowHeight : -rowHeight,
        )
      }
      style={styles.handle}
    >
      <View style={[styles.line, { backgroundColor: theme.muted }]} />
      <View style={[styles.line, { backgroundColor: theme.muted }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: rowHeight,
    marginHorizontal: -12,
    paddingLeft: 12,
    borderRadius: 14,
  },
  dragged: { zIndex: 1, elevation: 4 },
  name: { flex: 1 },
  handle: {
    width: 56,
    height: rowHeight,
    gap: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  line: { width: 18, height: 2, borderRadius: 1 },
});
