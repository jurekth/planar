import { offsetDay, todayKey } from "@newfront/data/days";
import { describeServed } from "@newfront/data/foods";
import {
  mealsAt,
  mealsOn,
  total,
  totals,
  type Meal,
  type Slot,
} from "@newfront/data/nutrition";
import { useSaveRecord } from "@newfront/data/records";
import { amount } from "@newfront/data/vitals";
import { mealSlots, type NutritionGoals } from "@newfront/domain";
import {
  BookmarkIcon,
  CopyIcon,
  PencilIcon,
  PlusIcon,
} from "@newfront/ui/components/icons";
import { StyleSheet, View } from "react-native";
import { Button, Problem } from "../../components/controls";
import { Panel } from "../../components/panel";
import { Text } from "../../components/text";
import { FoodLine } from "./food-line";
import { Intake } from "./nutrition-facts";

/** What is left of the day's energy, and what was eaten at each meal. */
export function Diary({
  day,
  records,
  goals,
  onAdd,
  onOpen,
  onKeep,
  onAim,
}: {
  day: string;
  records: Meal[];
  goals: NutritionGoals;
  onAdd: (slot: Slot) => void;
  onOpen: (entry: Meal) => void;
  onKeep: (slot: Slot, entries: Meal[]) => void;
  onAim: () => void;
}) {
  const { add, pending, error } = useSaveRecord();
  const logged = mealsOn(records, day);
  const before = mealsOn(records, offsetDay(day, -1));
  const copy = (entries: Meal[]) =>
    void add(
      day,
      entries.map(({ content }) => content),
      // The error shows below the meals.
    ).catch(() => undefined);
  return (
    <>
      <Panel
        title="Energy"
        aside={
          <Button
            size="small"
            variant="plain"
            icon={PencilIcon}
            label="Goals"
            onPress={onAim}
          />
        }
      >
        <Intake detailed amounts={totals(logged)} goals={goals} />
      </Panel>
      {mealSlots.map((slot) => {
        const entries = mealsAt(logged, slot);
        const earlier = mealsAt(before, slot);
        const energy = total(entries, "energy");
        const name = slot.toLowerCase();
        return (
          <Panel
            key={slot}
            title={slot}
            aside={
              energy !== undefined && (
                <Text weight="medium">{amount(energy, "kcal")}</Text>
              )
            }
            style={styles.slot}
          >
            {entries.map((entry) => (
              <FoodLine
                key={entry.id}
                name={entry.content.name}
                detail={describeServed(entry.content)}
                amounts={entry.content.nutrients}
                onOpen={() => onOpen(entry)}
              />
            ))}
            <View style={styles.actions}>
              <Button
                size="small"
                variant="plain"
                icon={PlusIcon}
                label="Add food"
                accessibilityLabel={`Add food to ${name}`}
                onPress={() => onAdd(slot)}
              />
              {entries.length > 1 && (
                <Button
                  size="small"
                  variant="plain"
                  icon={BookmarkIcon}
                  label="Save meal"
                  accessibilityLabel={`Save ${name} as a meal`}
                  onPress={() => onKeep(slot, entries)}
                />
              )}
              {!entries.length && earlier.length > 0 && (
                <Button
                  size="small"
                  variant="plain"
                  icon={CopyIcon}
                  label={
                    day === todayKey() ? "Copy yesterday" : "Copy day before"
                  }
                  accessibilityLabel={`Copy ${name} from the day before: ${earlier
                    .map((entry) => entry.content.name)
                    .join(", ")}`}
                  disabled={pending}
                  onPress={() => copy(earlier)}
                />
              )}
            </View>
          </Panel>
        );
      })}
      {error && <Problem>{error}</Problem>}
    </>
  );
}

const styles = StyleSheet.create({
  slot: { gap: 0, paddingBottom: 10 },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 4,
    marginLeft: -12,
  },
});
