import { todayKey } from "@newfront/data/days";
import { settleDraft } from "@newfront/data/dish-draft";
import { useFoodDialog } from "@newfront/data/food-dialog";
import { useFoodSearch } from "@newfront/data/foods";
import type { Meal, Slot } from "@newfront/data/nutrition";
import { mealSlots, type NutritionGoals } from "@newfront/domain";
import { useState, type ReactNode } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import { Button, Problem, Segmented } from "../../components/controls";
import { DatePicker } from "../../components/pickers";
import { Confirm, Sheet } from "../../components/sheet";
import { Heading, Text } from "../../components/text";
import { toast, ToastRegion } from "../../components/toast";
import { BarcodeScanner } from "./barcode-scanner";
import { DishFields, DishList, MealSummary } from "./dish-views";
import { FoodQuery, FoodResults } from "./food-search";
import { OwnFood } from "./own-food";
import { PortionFields } from "./portion-fields";

/** Finds foods and logs them to a meal, or changes one that was logged. */
export function FoodSheet({
  goals,
  onDelete,
  ...props
}: {
  day: string;
  slot: Slot;
  entry: Meal | null;
  /** Entries to save as a meal, which is all the sheet then does. */
  keep?: Meal[];
  meals: Meal[];
  goals: NutritionGoals;
  onClose: () => void;
  onDelete: (entry: Meal) => void;
}) {
  const { entry } = props;
  const dialog = useFoodDialog({
    ...props,
    onDishSaved: (name) => toast(`${name} saved`),
  });
  const { view, draft, slot, pending, error, recipe, full } = dialog;
  const found = useFoodSearch(dialog.text);
  const [deleting, setDeleting] = useState(false);
  const [scanning, setScanning] = useState(false);
  // The camera doesn't start again on returning to the search.
  if (scanning && view.show !== "search") setScanning(false);
  /** Why typed figures can't be used, by their name. */
  const [problems, setProblems] = useState<Record<string, string | undefined>>(
    {},
  );
  /** Going on was tried, so whatever is in the way shows. */
  const [tried, setTried] = useState(false);

  const back = () => {
    if (pending) return;
    if (scanning) setScanning(false);
    else dialog.back();
  };
  const typeFigures = (open: () => void) => () => {
    setProblems({});
    setTried(false);
    open();
  };
  const meal = (
    <Segmented
      label="Meal"
      value={slot}
      onChange={dialog.setSlot}
      options={mealSlots.map((value) => ({ value, label: value }))}
    />
  );
  const plain = (label: string, onPress: () => void) => (
    <Button
      variant="plain"
      label={label}
      disabled={pending}
      onPress={onPress}
    />
  );
  const submit = (label: string, onPress: () => void, disabled = false) => (
    <View style={styles.fill}>
      <Button
        label={pending ? "Saving…" : label}
        disabled={pending || disabled}
        onPress={onPress}
      />
    </View>
  );
  const frame = ({
    head,
    problem = error,
    actions,
    children,
  }: {
    /** Stays above the scrolling content. */
    head?: ReactNode;
    problem?: string | null;
    actions: ReactNode;
    children: ReactNode;
  }) => (
    <Sheet
      tall
      step={view.show}
      title={
        <View style={styles.head}>
          <Heading size="title" numberOfLines={2}>
            {dialog.title}
          </Heading>
          {head}
        </View>
      }
      onClose={back}
      footer={
        <>
          {/* The screen's own messages are hidden behind the sheet. */}
          <View pointerEvents="box-none" style={styles.toasts}>
            <ToastRegion />
          </View>
          {problem && <Problem>{problem}</Problem>}
          <View style={styles.actions}>{actions}</View>
        </>
      }
    >
      {children}
    </Sheet>
  );

  if (view.show === "own") {
    const { name, amounts } = view.draft;
    const unusable = Object.entries(problems).find(([, problem]) => problem);
    const wrong = !name.trim()
      ? "Enter a name."
      : unusable
        ? unusable.join(": ")
        : amounts.energy === undefined
          ? "Enter the energy."
          : null;
    return frame({
      problem: tried ? wrong : null,
      actions: (
        <>
          {plain("Back", dialog.back)}
          {submit("Continue", () => {
            if (wrong) setTried(true);
            else dialog.submitFood();
          })}
        </>
      ),
      children: (
        <OwnFood
          draft={view.draft}
          onChange={dialog.changeFood}
          onProblem={(name, problem) =>
            setProblems((others) => ({ ...others, [name]: problem }))
          }
        />
      ),
    });
  }

  if (view.show === "draft" && draft) {
    const { dish } = draft;
    return frame({
      problem: deleting ? null : error,
      actions: (
        <>
          {dish && (
            <Button
              variant="danger"
              label="Delete"
              disabled={pending}
              onPress={() => {
                dialog.reset();
                setDeleting(true);
              }}
            />
          )}
          {plain("Cancel", dialog.back)}
          {submit("Save", dialog.submitDraft, !settleDraft(draft))}
        </>
      ),
      children: (
        <>
          <DishFields
            draft={draft}
            goals={goals}
            onChange={dialog.setDraft}
            onAddFood={dialog.findFood}
            onOpenFood={dialog.openDraftFood}
          />
          {deleting && dish && (
            <Confirm
              danger
              title={`Delete ${dish.content.name}?`}
              description="Foods already logged stay in your diary."
              confirmLabel="Delete"
              pending={pending}
              error={error}
              onClose={() => {
                if (!pending) setDeleting(false);
              }}
              onConfirm={() =>
                dialog.deleteDish(dish, () => setDeleting(false))
              }
            />
          )}
        </>
      ),
    });
  }

  if (view.show === "dish") {
    const { dish } = view;
    return frame({
      actions: (
        <>
          {plain("Back", dialog.back)}
          {plain("Edit", () => dialog.editDish(dish))}
          {submit(`Add to ${slot.toLowerCase()}`, dialog.submitDish)}
        </>
      ),
      children: (
        <>
          <MealSummary dish={dish} goals={goals} />
          {meal}
        </>
      ),
    });
  }

  if (view.show === "portion") {
    const { choice, index } = view;
    return frame({
      actions: (
        <>
          {entry ? (
            <Button
              variant="danger"
              label="Delete"
              disabled={pending}
              onPress={() => onDelete(entry)}
            />
          ) : (
            plain("Back", dialog.back)
          )}
          {submit(
            entry || index !== undefined
              ? "Save"
              : `Add to ${draft ? draft.kind : slot.toLowerCase()}`,
            dialog.submitPortion,
            !choice.helping.quantity,
          )}
        </>
      ),
      children: (
        <>
          <PortionFields
            choice={choice}
            goals={goals}
            onChange={dialog.measure}
            onSubmit={dialog.submitPortion}
            edit={
              recipe
                ? { label: "Recipe", run: () => dialog.editDish(recipe) }
                : { label: "Nutrition", run: typeFigures(dialog.correctFood) }
            }
          />
          {!draft && meal}
          {entry && (
            <View style={styles.date}>
              <DatePicker
                label="Date"
                max={todayKey()}
                value={dialog.day}
                onChange={dialog.setDay}
              />
            </View>
          )}
        </>
      ),
    });
  }

  return frame({
    head: (
      <>
        {!draft && meal}
        <FoodQuery
          text={dialog.text}
          onText={dialog.setText}
          scanning={scanning}
          onScan={() => {
            Keyboard.dismiss();
            setScanning(!scanning);
          }}
        />
      </>
    ),
    problem: full ? "This has the most foods it can hold." : error,
    actions: (
      <>
        <Button
          variant="secondary"
          label="Create food"
          onPress={typeFigures(dialog.createFood)}
        />
        <Text
          accessibilityLiveRegion="polite"
          size="mini"
          tone="muted"
          align="right"
          numberOfLines={1}
          style={styles.fill}
        >
          {dialog.progress}
        </Text>
        <Button label="Done" disabled={pending} onPress={dialog.back} />
      </>
    ),
    children: (
      <>
        {scanning && (
          <BarcodeScanner
            onFound={(code) => {
              setScanning(false);
              dialog.setText(code);
            }}
          />
        )}
        <FoodResults
          found={found}
          past={dialog.past()}
          dishesFailed={dialog.dishes.failed && dialog.dishes.retry}
          saved={(typed) => {
            const dishes = dialog.dishes.matching(typed);
            return (
              dishes && (
                <DishList
                  key={typed}
                  dishes={dishes}
                  added={dialog.addedDish}
                  pending={pending}
                  onOpen={dialog.openDish}
                  onAdd={dialog.addDish}
                  onNew={typed ? null : dialog.newDish}
                />
              )
            );
          }}
          added={dialog.addedFood}
          pending={pending || full}
          onOpen={dialog.open}
          onAdd={dialog.add}
        />
      </>
    ),
  });
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { gap: 12 },
  toasts: { position: "absolute", top: 0, left: 0, right: 0, height: 0 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  date: { flexDirection: "row" },
});
