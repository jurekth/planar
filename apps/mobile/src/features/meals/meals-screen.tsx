import { slotNow, type Meal, type Slot } from "@newfront/data/nutrition";
import { useProfile } from "@newfront/data/profile";
import { useRecords, useSaveRecord } from "@newfront/data/records";
import { referenceGoals } from "@newfront/domain";
import { PlusIcon } from "@newfront/ui/components/icons";
import { useState } from "react";
import { StyleSheet } from "react-native";
import { IconButton } from "../../components/controls";
import { DayLinks } from "../../components/day-links";
import { Panel } from "../../components/panel";
import { DayHead } from "../../components/pickers";
import { Loaded, Screen } from "../../components/screen";
import { Confirm } from "../../components/sheet";
import { Heading, Text } from "../../components/text";
import { useDay } from "../../lib/navigation";
import { Diary } from "./diary";
import { FoodSheet } from "./food-sheet";
import { GoalsEditor } from "./goals-editor";
import { MealsArt } from "./meals-art";

export function MealsScreen() {
  return (
    <Screen>
      <Loaded label="your meals" query={useRecords()}>
        {(records) => (
          <Meals
            records={records.filter(
              (record): record is Meal => record.content.kind === "meal",
            )}
          />
        )}
      </Loaded>
    </Screen>
  );
}

function Meals({ records }: { records: Meal[] }) {
  const [day, setDay] = useDay();
  const [logging, setLogging] = useState<{
    slot: Slot;
    entry: Meal | null;
    /** Entries to save as a meal. */
    keep?: Meal[];
  }>();
  const [deleting, setDeleting] = useState<Meal>();
  const [aiming, setAiming] = useState(false);
  const { write, pending, error, reset } = useSaveRecord();
  const goals = useProfile().data?.goals ?? referenceGoals;
  return (
    <>
      <DayHead day={day} onChange={setDay}>
        <IconButton
          filled
          icon={PlusIcon}
          label="Add food"
          onPress={() => setLogging({ slot: slotNow(), entry: null })}
        />
      </DayHead>
      {!records.length && (
        <Panel style={styles.intro}>
          <MealsArt />
          <Heading align="center">No meals yet</Heading>
          <Text tone="muted" align="center">
            Add a food to see its nutrients and how your days compare.
          </Text>
        </Panel>
      )}
      <Diary
        day={day}
        records={records}
        goals={goals}
        onAdd={(slot) => setLogging({ slot, entry: null })}
        onOpen={(entry) => setLogging({ slot: entry.content.slot, entry })}
        onKeep={(slot, keep) => setLogging({ slot, entry: null, keep })}
        onAim={() => setAiming(true)}
      />
      <DayLinks day={day} from="/meals" />
      {logging && (
        <FoodSheet
          {...logging}
          day={day}
          meals={records}
          goals={goals}
          onClose={() => setLogging(undefined)}
          onDelete={(entry) => {
            reset();
            setLogging(undefined);
            setDeleting(entry);
          }}
        />
      )}
      {aiming && <GoalsEditor onClose={() => setAiming(false)} />}
      {deleting && (
        <Confirm
          danger
          title={`Delete ${deleting.content.name}?`}
          description="This can’t be undone."
          confirmLabel="Delete"
          pending={pending}
          error={error}
          onClose={() => {
            if (!pending) setDeleting(undefined);
          }}
          onConfirm={() =>
            void write(deleting.id, deleting, null).then(
              () => setDeleting(undefined),
              // The sheet stays open and shows the error.
              () => undefined,
            )
          }
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  intro: { alignItems: "center", gap: 6 },
});
