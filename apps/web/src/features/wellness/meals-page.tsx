import { useState } from "react";
import {
  mealSlots,
  referenceGoals,
  type NutritionGoals,
} from "@newfront/domain";
import { ConfirmDialog } from "@newfront/ui/components/alert-dialog";
import { Button, IconButton } from "@newfront/ui/components/button";
import {
  BookmarkIcon,
  CopyIcon,
  MealIcon,
  PencilIcon,
  PlusIcon,
} from "@newfront/ui/components/icons";
import { offsetDay } from "@newfront/data/days";
import {
  describeIntake,
  energyLeft,
  mealsAt,
  mealsOn,
  nutrient,
  nutrientCards,
  nutrientSeries,
  nutrientTrend,
  slotNow,
  total,
  totals,
  type Followed,
  type Meal,
  type Slot,
} from "@newfront/data/nutrition";
import { useSaveRecord } from "@newfront/data/records";
import { amount } from "@newfront/data/vitals";
import { describeServed, energyText } from "@newfront/data/foods";
import { weekNutrition } from "@newfront/data/nutrition-score";
import { useProfile } from "@newfront/data/profile";
import { MealsArt } from "@/components/illustrations";
import { useDay } from "@/features/day/use-day";
import { FoodDialog } from "./food-dialog";
import { GoalsEditor } from "./goals-editor";
import { EnergyRing, MacroMeters, NutritionFacts } from "./nutrition-facts";
import { NutritionScore } from "./nutrition-score";
import { RecordScreen } from "./records";
import { DayHead } from "./shared";
import { TrendChart } from "./trend-chart";

export function MealsPage() {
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
  const add = (slot = slotNow()) => setLogging({ slot, entry: null });
  const dialog = (records: Meal[]) =>
    logging && (
      <FoodDialog
        day={day}
        slot={logging.slot}
        entry={logging.entry}
        keep={logging.keep}
        meals={records}
        goals={goals}
        onClose={() => setLogging(undefined)}
        onDelete={(entry) => {
          reset();
          setLogging(undefined);
          setDeleting(entry);
        }}
      />
    );
  return (
    <>
      <RecordScreen title="Nutrition" kind="meal" dialog={dialog}>
        {(records) => (
          <>
            <DayHead day={day} onChange={setDay}>
              <Button size="sm" onClick={() => add()}>
                <PlusIcon size={14} />
                Add food
              </Button>
            </DayHead>
            {!records.length && (
              <section className="panel meals-intro">
                <MealsArt />
                <div>
                  <h2>No meals yet</h2>
                  <p>
                    Add a food to see its nutrients and how your days compare.
                  </p>
                </div>
              </section>
            )}
            <Diary
              day={day}
              records={records}
              goals={goals}
              onAdd={add}
              onOpen={(entry) =>
                setLogging({ slot: entry.content.slot, entry })
              }
              onKeep={(slot, keep) => setLogging({ slot, entry: null, keep })}
              onAim={() => setAiming(true)}
            />
            {records.length > 0 && (
              <>
                <NutritionScore week={weekNutrition(records, day, goals)} />
                <DayNutrition day={day} records={records} goals={goals} />
              </>
            )}
          </>
        )}
      </RecordScreen>
      {aiming && <GoalsEditor onClose={() => setAiming(false)} />}
      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.content.name}?`}
          description="This can’t be undone."
          confirmLabel="Delete"
          pending={pending}
          onClose={() => setDeleting(undefined)}
          onConfirm={() =>
            void write(deleting.id, deleting, null).then(
              () => setDeleting(undefined),
              // The dialog stays open and shows the error.
              () => undefined,
            )
          }
        >
          {error && (
            <p role="alert" className="tracker-error">
              {error}
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}

/** What was eaten at each meal, beside what is left of the day's energy. */
function Diary({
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
  const eaten = totals(logged);
  const before = mealsOn(records, offsetDay(day, -1));
  const left = energyLeft(eaten, goals);
  const copy = (entries: Meal[]) =>
    void add(
      day,
      entries.map(({ content }) => content),
      // The error shows below the meals.
    ).catch(() => undefined);
  return (
    <div className="diary">
      <section className="panel day-energy" aria-label="Energy">
        <header className="card-head">
          <h2 className="card-label">Energy</h2>
          <Button size="xs" variant="ghost" onClick={onAim}>
            <PencilIcon size={13} />
            Goals
          </Button>
        </header>
        <EnergyRing amounts={eaten} goal={goals.energy}>
          <strong>{left.value}</strong>
          {left.label}
          {eaten.energy !== undefined && (
            <span>
              {amount(eaten.energy)} of {amount(goals.energy)}
            </span>
          )}
        </EnergyRing>
        <MacroMeters amounts={eaten} goals={goals} />
      </section>
      <div className="slots" data-empty={!logged.length || undefined}>
        {mealSlots.map((slot) => {
          const entries = mealsAt(logged, slot);
          const earlier = mealsAt(before, slot);
          const energy = total(entries, "energy");
          return (
            <section key={slot} className="panel" aria-label={slot}>
              <header className="card-head">
                <h2 className="card-label">{slot}</h2>
                <div className="slot-actions">
                  {energy !== undefined && (
                    <span className="slot-energy">
                      {amount(energy, "kcal")}
                    </span>
                  )}
                  {entries.length > 1 && (
                    <Button
                      size="xs"
                      variant="ghost"
                      aria-label={`Save ${slot.toLowerCase()} as a meal`}
                      onClick={() => onKeep(slot, entries)}
                    >
                      <BookmarkIcon size={13} />
                      Save
                    </Button>
                  )}
                  {!entries.length && earlier.length > 0 && (
                    <Button
                      size="xs"
                      variant="ghost"
                      disabled={pending}
                      aria-label={`Copy ${slot.toLowerCase()} from the day before`}
                      title={earlier.map((e) => e.content.name).join(", ")}
                      onClick={() => copy(earlier)}
                    >
                      <CopyIcon size={13} />
                      Copy
                    </Button>
                  )}
                  <IconButton
                    label={`Add food to ${slot.toLowerCase()}`}
                    onClick={() => onAdd(slot)}
                  >
                    <PlusIcon size={14} />
                  </IconButton>
                </div>
              </header>
              {entries.length > 0 && (
                <ul>
                  {entries.map((entry) => (
                    <li key={entry.id}>
                      <button
                        className="meal-row"
                        onClick={() => onOpen(entry)}
                      >
                        <span>
                          <strong>{entry.content.name}</strong>
                          <small>{describeServed(entry.content)}</small>
                        </span>
                        <span>{energyText(entry.content.nutrients)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="tracker-error">
          {error}
        </p>
      )}
    </div>
  );
}

function DayNutrition({
  day,
  records,
  goals,
}: {
  day: string;
  records: Meal[];
  goals: NutritionGoals;
}) {
  const eaten = totals(mealsOn(records, day));
  const [selected, setSelected] = useState<Followed>("macros");
  const [picked, pick] = useState<string>();
  return (
    <>
      <div className="nutrient-tabs" role="group" aria-label="Nutrients">
        <button
          type="button"
          data-series="neutral"
          aria-pressed={selected === "macros"}
          onClick={() => setSelected("macros")}
        >
          <MealIcon size={14} />
          <span>Macros</span>
        </button>
        {nutrientCards.map(({ id, icon: Icon }) => {
          const { label, unit } = nutrient(id);
          const value = eaten[id];
          const note = describeIntake(id, value, goals);
          return (
            <button
              key={id}
              type="button"
              data-series={nutrientSeries(id)}
              aria-pressed={id === selected}
              onClick={() => setSelected(id)}
            >
              <Icon size={14} />
              <span>{label}</span>
              {value !== undefined && (
                <strong>
                  {amount(value, unit)}
                  {note && <small> · {note}</small>}
                </strong>
              )}
            </button>
          );
        })}
      </div>
      <TrendChart
        {...nutrientTrend(records, day, selected)}
        selected={picked}
        onSelect={pick}
      />
      {Object.keys(eaten).length > 0 && (
        <NutritionFacts amounts={eaten} goals={goals} />
      )}
    </>
  );
}
