import { clinicalGroups, type ClinicalContent } from "@newfront/domain";
import {
  inRange,
  rangeStatus,
  rangeText,
  resultAmount,
  resultsByTest,
  testKey,
  type Result,
} from "@newfront/data/clinical";
import { dayDate, formatDay, shortDate } from "@newfront/data/days";
import { useProfile } from "@newfront/data/profile";
import { useRecordEditor } from "@newfront/data/records";
import { PlusIcon } from "@newfront/ui/components/icons";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { IconButton } from "../../components/controls";
import { Panel } from "../../components/panel";
import { Empty, PageHead } from "../../components/screen";
import { Confirm } from "../../components/sheet";
import { Heading, Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { BiologicalAgeCard } from "../health/biological-age";
import { RecordScreen } from "../workouts/record-screen";
import { ClinicalArt } from "./clinical-art";
import { HistorySheet } from "./history-sheet";
import { RangeBar, Status } from "./range";
import { ResultEditor } from "./result-editor";

export function ClinicalScreen() {
  const ageMethod = useProfile().data?.ageMethod;
  const { open, editing, deleting } = useRecordEditor<ClinicalContent>();
  /** The test whose history is shown. */
  const [opened, setOpened] = useState<string>();
  const add = { label: "Add result", onPress: () => open(null) };
  return (
    <>
      <RecordScreen
        label="your results"
        kind="clinical"
        art={<ClinicalArt />}
        empty={
          <Empty
            title="No results yet"
            hint="Add a blood test to see what is in range and estimate your biological age."
            action={add}
          />
        }
      >
        {(records) => {
          const tests = resultsByTest(records);
          const latest = [...tests.values()].map((list) => list[0]!);
          const latestDay = records[0]!.day;
          const history = opened && tests.get(opened);
          return (
            <>
              <PageHead
                title={
                  <View>
                    <Heading size="title">Clinical</Heading>
                    <Text size="mini" tone="muted">
                      Updated {formatDay(latestDay)}
                    </Text>
                  </View>
                }
              >
                <IconButton filled icon={PlusIcon} {...add} />
              </PageHead>
              <Summary latest={latest} onOpen={setOpened} />
              {ageMethod !== "wearable" && <BiologicalAgeCard />}
              {clinicalGroups.map((group) => {
                const shown = latest.filter((r) => r.content.group === group);
                return (
                  !!shown.length && (
                    <Panel key={group} title={group}>
                      <View style={styles.list}>
                        {shown.map((result) => (
                          <ResultRow
                            key={result.id}
                            result={result}
                            latestDay={latestDay}
                            onOpen={setOpened}
                          />
                        ))}
                      </View>
                    </Panel>
                  )
                );
              })}
              {history && (
                <HistorySheet
                  results={history}
                  onClose={() => setOpened(undefined)}
                  onEdit={(result) => {
                    setOpened(undefined);
                    open(result);
                  }}
                />
              )}
            </>
          );
        }}
      </RecordScreen>
      {editing && (
        <ResultEditor
          {...editing.props}
          record={editing.record}
          onSave={editing.save}
        />
      )}
      {deleting && <Confirm danger {...deleting} />}
    </>
  );
}

function ResultRow({
  result: { day, content },
  latestDay,
  onOpen,
}: {
  result: Result;
  latestDay: string;
  onOpen: (test: string) => void;
}) {
  const theme = useTheme();
  const status = rangeStatus(content);
  const range = rangeText(content);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        content.name,
        resultAmount(content.value, content.unit),
        status?.label,
      ]
        .filter(Boolean)
        .join(", ")}
      onPress={() => onOpen(testKey(content))}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: theme.pressed },
      ]}
    >
      <View style={styles.columns}>
        <View style={styles.fill}>
          <Text weight="medium" numberOfLines={1}>
            {content.name}
          </Text>
          {status?.series === "outsideRange" ? (
            <Status content={content} note={range} />
          ) : (
            range && (
              <Text size="mini" tone="muted">
                {range}
              </Text>
            )
          )}
        </View>
        <View style={styles.end}>
          <Text weight="semibold">
            {resultAmount(content.value)}
            <Text size="mini" tone="muted">
              {" " + content.unit}
            </Text>
          </Text>
          {day !== latestDay && (
            <Text size="mini" tone="muted">
              {shortDate.format(dayDate(day))}
            </Text>
          )}
        </View>
      </View>
      <RangeBar content={content} />
    </Pressable>
  );
}

/** How many current results are in range, and which are not. */
function Summary({
  latest,
  onOpen,
}: {
  latest: Result[];
  onOpen: (test: string) => void;
}) {
  const theme = useTheme();
  const { of, within, outside } = inRange(latest);
  const parts = [
    { series: "inRange", count: within },
    { series: "outsideRange", count: outside.length },
  ] as const;
  return (
    <Panel title="In range">
      <Text size="hero" weight="semibold">
        {within}
        <Text size="section" tone="muted">
          {" of " + of}
        </Text>
      </Text>
      <View style={styles.parts}>
        {parts.map(
          ({ series, count }) =>
            count > 0 && (
              <View
                key={series}
                style={[
                  styles.part,
                  { flexGrow: count, backgroundColor: theme.series[series] },
                ]}
              />
            ),
        )}
      </View>
      {outside.length > 0 && (
        <View style={styles.list}>
          {outside.map(({ id, content }) => (
            <Pressable
              key={id}
              accessibilityRole="button"
              onPress={() => onOpen(testKey(content))}
              style={({ pressed }) => [
                styles.flagged,
                pressed && { backgroundColor: theme.pressed },
              ]}
            >
              <View style={styles.fill}>
                <Text numberOfLines={1}>{content.name}</Text>
                <Status content={content} />
              </View>
              <Text weight="medium">
                {resultAmount(content.value, content.unit)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  end: { alignItems: "flex-end" },
  // The pressed fill reaches past the text, which stays on the panel's edge.
  list: { marginHorizontal: -10, marginVertical: -4 },
  row: {
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 16,
  },
  columns: { flexDirection: "row", gap: 12 },
  parts: { flexDirection: "row", gap: 3 },
  part: { flexBasis: 0, height: 8, borderRadius: 4 },
  flagged: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
  },
});
