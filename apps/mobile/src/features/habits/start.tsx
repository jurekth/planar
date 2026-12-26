import { activityIcon } from "@newfront/data/activity-icon";
import { kindHints, useHabitStart } from "@newfront/data/habit-start";
import type { Change } from "@newfront/domain";
import { PlusIcon } from "@newfront/ui/components/icons";
import { StyleSheet, View } from "react-native";
import { Circle, G, Path } from "react-native-svg";
import { Button, Problem } from "../../components/controls";
import { gutter } from "../../components/screen";
import { OptionRow } from "../../components/sheet";
import { Heading } from "../../components/text";
import { faded, useTheme } from "../../lib/theme";
import {
  Art,
  Part,
  Sheet,
  Sparkle,
  Squares,
  usePaper,
} from "../../components/illustrations";
import { HabitEditor } from "./habit-editor";

/** First use: choose which activities to track. */
export function Start({
  onStart,
  pending,
  error,
}: {
  onStart: (changes: Change[]) => void;
  pending: boolean;
  error: string | null;
}) {
  const theme = useTheme();
  const { options, chosen, toggle, changes, full, adding, add } =
    useHabitStart();
  return (
    <>
      <View style={styles.intro}>
        <HabitsArt />
        <Heading size="headline" align="center">
          What do you want to track?
        </Heading>
      </View>
      <View style={styles.options}>
        {options.map((item) => (
          <OptionRow
            key={item.id}
            label={item.name}
            note={item.unit ?? kindHints[item.kind]}
            icon={activityIcon(item)}
            color={theme.hues[item.color]}
            selected={chosen.includes(item.id)}
            disabled={pending}
            onPress={() => toggle(item.id)}
          />
        ))}
        <OptionRow
          label="Add your own"
          icon={PlusIcon}
          disabled={pending || full}
          onPress={add}
        />
      </View>
      {error && <Problem>{error}</Problem>}
      <Button
        label={pending ? "Saving…" : "Start tracking"}
        disabled={pending || !changes.length}
        onPress={() => onStart(changes)}
      />
      {adding && <HabitEditor {...adding} />}
    </>
  );
}

/** Previews the habits' days, like the web app's drawing. */
function HabitsArt() {
  const { series } = useTheme();
  const paper = usePaper();
  const habits = [
    series.biologicalAge,
    series.sleepScore,
    series.activityScore,
    series.recovery,
  ];
  return (
    <Art glow="inRange">
      <Part at={[156, 94]}>
        <Sheet w={228} h={132} r={24} />
        {habits.map((color, i) => (
          <G key={i} transform={`translate(-88 ${-39 + i * 26})`}>
            <Circle r={9} fill={faded(color, 0.18)} />
            <Circle r={4} fill={color} />
          </G>
        ))}
        <G transform="translate(-66 -49)">
          <Squares
            rows={[
              [0, 2, 1, 3, 2, 3],
              [1, 0, 2, 2, 3, 3],
              [2, 1, 3, 0, 3, 2],
              [1, 3, 2, 3, 2, 3],
            ]}
            size={20}
            gap={6}
          />
        </G>
      </Part>
      <Part at={[258, 148]}>
        <Circle {...paper} r={30} />
        <Circle r={26} fill={series.inRange} />
        <Path stroke="#ffffff" strokeWidth={5.2} d="M-10.9 1l7.8 7.8 14-16.1" />
      </Part>
      <Sparkle x={286} y={40} r={9} fill={series.outsideRange} />
      <Sparkle x={24} y={164} r={6} fill={series.inRange} />
    </Art>
  );
}

const styles = StyleSheet.create({
  intro: { alignItems: "center", gap: 12, marginTop: 8 },
  options: { marginHorizontal: -gutter },
});
