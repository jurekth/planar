import type { Tracker } from "@newfront/data/tracker";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

/** Holds still while the entries of other days stand in for those being loaded. */
export function Entries({
  tracker: {
    query: { isPlaceholderData: waiting },
  },
  children,
}: {
  tracker: Tracker;
  children: ReactNode;
}) {
  return (
    <View
      pointerEvents={waiting ? "none" : "auto"}
      accessibilityState={{ busy: waiting }}
      style={[styles.entries, waiting && styles.waiting]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  entries: { gap: 12 },
  waiting: { opacity: 0.6 },
});
