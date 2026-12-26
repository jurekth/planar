import {
  dailyTarget,
  macros,
  nutrientGroups,
  nutrients,
  type NutrientAmounts,
  type NutritionGoals,
} from "@newfront/domain";
import { energyText } from "@newfront/data/foods";
import {
  energyArcs,
  energyLeft,
  nutrient,
  nutrientSeries,
  percent,
} from "@newfront/data/nutrition";
import { amount } from "@newfront/data/vitals";
import { StyleSheet, View } from "react-native";
import { Arc, Gauge, Meter } from "../../components/figures";
import { Panel } from "../../components/panel";
import { Heading, Text } from "../../components/text";

/** The energy ring: filled by each macro up to the goal, or shared out among them without one. */
function EnergyRing({
  amounts,
  goal,
  value,
  label,
  note,
}: {
  amounts: NutrientAmounts;
  goal?: number;
  value: string;
  /** Names the value. */
  label: string;
  note?: string;
}) {
  return (
    <View accessible>
      <Gauge
        size={128}
        arcs={
          <>
            <Arc series="neutral" radius={91} width={14} length={0} />
            {energyArcs(amounts, goal).map(({ id, start, length }) => (
              <Arc
                key={id}
                series={id}
                radius={91}
                width={14}
                round={false}
                track={false}
                start={start}
                length={length}
              />
            ))}
          </>
        }
      >
        <Text size="title" weight="semibold">
          {value}
        </Text>
        <Text size="micro" tone="muted">
          {label}
        </Text>
        {note && (
          <Text size="micro" tone="muted">
            {note}
          </Text>
        )}
      </Gauge>
    </View>
  );
}
/** Protein, carbs and fat against the day's goals. */
function MacroMeters({
  amounts,
  goals,
}: {
  amounts: NutrientAmounts;
  goals: NutritionGoals;
}) {
  return (
    <View style={styles.meters}>
      {macros.map(({ id }) => (
        <View key={id} accessible style={styles.meter}>
          <View style={styles.line}>
            <Text weight="medium" style={styles.fill}>
              {nutrient(id).label}
            </Text>
            <Text weight="semibold">
              {amounts[id] === undefined ? "—" : amount(amounts[id])}
              <Text size="mini" tone="muted">
                {` of ${goals[id]} g`}
              </Text>
            </Text>
          </View>
          <Meter series={id} value={(amounts[id] ?? 0) / (goals[id] || 1)} />
        </View>
      ))}
    </View>
  );
}

/** The day's energy and macros against their goals. */
export function Intake({
  amounts,
  goals,
  detailed = false,
}: {
  amounts: NutrientAmounts;
  goals: NutritionGoals;
  /** States the energy eaten too. */
  detailed?: boolean;
}) {
  return (
    <View style={styles.intake}>
      <EnergyRing
        amounts={amounts}
        goal={goals.energy}
        {...energyLeft(amounts, goals)}
        note={
          detailed
            ? `${amount(amounts.energy ?? 0)} of ${amount(goals.energy)}`
            : undefined
        }
      />
      <MacroMeters amounts={amounts} goals={goals} />
    </View>
  );
}
/** What a food or several hold, however much of the day's goal that is. */
export function Nutrition({
  amounts,
  goals,
  note,
}: {
  amounts: NutrientAmounts;
  goals: NutritionGoals;
  /** What the energy is for. */
  note?: string;
}) {
  return (
    <View style={styles.intake}>
      <EnergyRing
        amounts={amounts}
        value={energyText(amounts)}
        label="kcal"
        note={note}
      />
      <MacroMeters amounts={amounts} goals={goals} />
    </View>
  );
}

/** Every nutrient by group. */
export function NutritionFacts({
  amounts,
  goals,
  plain = false,
}: {
  amounts: NutrientAmounts;
  goals: NutritionGoals;
  /** Leaves out the panels, for a place that already is one. */
  plain?: boolean;
}) {
  return nutrientGroups.map((group) => {
    const rows = nutrients
      .filter((n) => n.group === group)
      .map((n) => {
        const value = amounts[n.id];
        const daily = dailyTarget(n.id, goals);
        return (
          <View key={n.id} accessible style={styles.fact}>
            <View style={styles.line}>
              <Text numberOfLines={1} style={styles.fill}>
                {n.label}
              </Text>
              <Text>{value === undefined ? "—" : amount(value, n.unit)}</Text>
              <Text
                size="mini"
                tone="muted"
                align="right"
                numberOfLines={1}
                style={styles.percent}
              >
                {value !== undefined && daily ? percent(value, daily) : ""}
              </Text>
            </View>
            {!!daily && (
              <Meter
                series={nutrientSeries(n.id)}
                value={(value ?? 0) / daily}
              />
            )}
          </View>
        );
      });
    return plain ? (
      <View key={group} style={styles.group}>
        <Heading size="small">{group}</Heading>
        {rows}
      </View>
    ) : (
      <Panel key={group} title={group}>
        {rows}
      </Panel>
    );
  });
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  intake: { flexDirection: "row", alignItems: "center", gap: 20 },
  meters: { flex: 1, gap: 14 },
  meter: { gap: 6 },
  line: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  fact: { gap: 6 },
  percent: { minWidth: 44 },
  group: { gap: 12 },
});
