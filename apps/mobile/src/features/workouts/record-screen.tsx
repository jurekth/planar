import type { RecordContent } from "@newfront/domain";
import { useRecordsOf, type RecordOf } from "@newfront/data/records";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Loaded, Screen } from "../../components/screen";

/** Loads one kind of record, and shows `empty` in place of the screen when there are none. */
export function RecordScreen<K extends RecordContent["kind"]>({
  label,
  kind,
  art,
  empty,
  children,
}: {
  /** What is loaded, as in "your workouts". */
  label: string;
  kind: K;
  /** Drawn above `empty`. */
  art: ReactNode;
  empty: ReactNode;
  children: (records: RecordOf<K>[]) => ReactNode;
}) {
  const query = useRecordsOf(kind);
  return (
    <Screen>
      <Loaded label={label} query={query}>
        {(records) =>
          records.length ? (
            children(records)
          ) : (
            <View style={styles.empty}>
              <View style={styles.center}>
                {art}
                {empty}
              </View>
            </View>
          )
        }
      </Loaded>
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { flexGrow: 1, justifyContent: "center" },
  center: { alignItems: "center" },
});
