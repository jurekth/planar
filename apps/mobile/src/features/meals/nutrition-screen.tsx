import {
  describeIntake,
  mealsOn,
  nutrient,
  nutrientCards,
  nutrientSeries,
  nutrientTrend,
  totals,
  type Followed,
  type Meal,
} from "@newfront/data/nutrition";
import { weekNutrition } from "@newfront/data/nutrition-score";
import { useProfile } from "@newfront/data/profile";
import { amount } from "@newfront/data/vitals";
import { macros, referenceGoals } from "@newfront/domain";
import { MealIcon } from "@newfront/ui/components/icons";
import { useState } from "react";
import { StyleSheet } from "react-native";
import { KpiCard } from "../../components/figures";
import { Columns } from "../../components/panel";
import { DayHead } from "../../components/pickers";
import { Empty } from "../../components/screen";
import { Heading } from "../../components/text";
import { TrendChart } from "../../components/trend-chart";
import { useDay, useNavigation } from "../../lib/navigation";
import { RecordScreen } from "../workouts/record-screen";
import { MealsArt } from "./meals-art";
import { NutritionFacts } from "./nutrition-facts";
import { NutritionScore } from "./nutrition-score";

/** What a day's food held, beside the days before it. */
export function NutritionScreen() {
  const { open } = useNavigation();
  return (
    <RecordScreen
      label="your nutrition"
      kind="meal"
      art={<MealsArt />}
      empty={
        <Empty
          title="No meals yet"
          hint="Add a food to see its nutrients and how your days compare."
          action={{ label: "Open diary", onPress: () => open("/meals") }}
        />
      }
    >
      {(records) => <Nutrition records={records} />}
    </RecordScreen>
  );
}

function Nutrition({ records }: { records: Meal[] }) {
  const [day, setDay] = useDay();
  const goals = useProfile().data?.goals ?? referenceGoals;
  const eaten = totals(mealsOn(records, day));
  const [selected, setSelected] = useState<Followed>("macros");
  const [picked, pick] = useState<string>();
  return (
    <>
      <DayHead day={day} onChange={setDay} />
      <NutritionScore week={weekNutrition(records, day, goals)} />
      <KpiCard
        series="neutral"
        icon={MealIcon}
        label="Macros"
        value={macros
          .map(({ id }) => (eaten[id] === undefined ? "—" : amount(eaten[id])))
          .join(" · ")}
        note="Protein · Carbs · Fat, g"
        selected={selected === "macros"}
        onSelect={() => setSelected("macros")}
      />
      <Columns count={2}>
        {nutrientCards.map(({ id, icon }) => {
          const { label, unit } = nutrient(id);
          const value = eaten[id];
          return (
            <KpiCard
              key={id}
              series={nutrientSeries(id)}
              icon={icon}
              label={label}
              value={value === undefined ? "—" : amount(value, unit)}
              note={describeIntake(id, value, goals)}
              selected={id === selected}
              onSelect={() => setSelected(id)}
            />
          );
        })}
      </Columns>
      <TrendChart
        {...nutrientTrend(records, day, selected)}
        selected={picked}
        onSelect={pick}
      />
      {Object.keys(eaten).length > 0 && (
        <>
          <Heading style={styles.section}>All nutrients</Heading>
          <NutritionFacts amounts={eaten} goals={goals} />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 12 },
});
