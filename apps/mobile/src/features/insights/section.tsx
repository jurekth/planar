import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Heading } from "../../components/text";

/** A named group of cards further down the page. */
export function Section({
  title,
  aside,
  children,
}: {
  title: string;
  /** Stands across from the title. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Heading>{title}</Heading>
        {aside}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, marginTop: 12 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 32,
  },
});
