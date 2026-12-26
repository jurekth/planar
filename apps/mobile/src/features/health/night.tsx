import { efficiency, hours, inBed, stagesOf } from "@newfront/data/night";
import { whole } from "@newfront/data/vitals";
import { duration, type Night } from "@newfront/domain";
import { StyleSheet, View } from "react-native";
import { Figures, Value } from "../../components/figures";
import { Panel } from "../../components/panel";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";

/** What a night was made of, each stage as wide as its share. */
export function StageBar({
  reading,
  height = 24,
}: {
  reading: Night;
  height?: number;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.bar, { height, borderRadius: height / 3 }]}>
      {stagesOf(reading).map(
        ({ label, series, minutes }) =>
          minutes > 0 && (
            <View
              key={label}
              style={[
                styles.stage,
                { flexGrow: minutes, backgroundColor: theme.series[series] },
              ]}
            />
          ),
      )}
    </View>
  );
}

/** How long one night was and what it was made of. */
export function NightPanel({ reading }: { reading: Night }) {
  const efficient = efficiency(reading);
  return (
    <Panel
      title="Time asleep"
      aside={
        <Text size="mini" tone="muted">
          {hours(reading)}
        </Text>
      }
    >
      <View accessible>
        <Value size="hero">{duration(reading.sleepMinutes)}</Value>
        <Text size="mini" tone="muted">
          {duration(inBed(reading))} in bed
          {efficient !== null && ` · ${whole("%")(efficient)} efficiency`}
        </Text>
      </View>
      <StageBar reading={reading} />
      <Figures
        items={stagesOf(reading).map(({ label, series, minutes }) => ({
          series,
          label,
          value: duration(minutes),
          note: inBed(reading)
            ? whole("%")((minutes / inBed(reading)) * 100)
            : undefined,
        }))}
      />
    </Panel>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", gap: 2, overflow: "hidden" },
  stage: { flexBasis: 0, borderRadius: 3 },
});
