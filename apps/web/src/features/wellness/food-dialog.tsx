import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  mealSlots,
  type Food,
  type Helping,
  type Nutrient,
  type NutritionGoals,
} from "@newfront/domain";
import { ConfirmDialog } from "@newfront/ui/components/alert-dialog";
import { Button, IconButton } from "@newfront/ui/components/button";
import { Dialog } from "@newfront/ui/components/dialog";
import {
  BarcodeIcon,
  PencilIcon,
  SearchIcon,
} from "@newfront/ui/components/icons";
import { Input } from "@newfront/ui/components/input";
import { Disclosure } from "@newfront/ui/components/primitives";
import { Segmented } from "@newfront/ui/components/segmented";
import { Skeleton } from "@newfront/ui/components/skeleton";
import { todayKey } from "@newfront/data/days";
import { settleDraft } from "@newfront/data/dish-draft";
import { useFoodDialog } from "@newfront/data/food-dialog";
import {
  draftUnit,
  labelNutrients,
  otherNutrients,
  type FoodDraft,
} from "@newfront/data/food-draft";
import type { Meal, Slot } from "@newfront/data/nutrition";
import {
  describeChoice,
  energyText,
  helpingNutrients,
  measuresOf,
  mostEaten,
  quantityScale,
  searchParts,
  useFoodSearch,
  weigh,
  type Choice,
} from "@newfront/data/foods";
import { DatePicker } from "@/components/date-picker";
import { Amount, FigureInput } from "@/components/amount";
import { toast } from "@/components/toast";
import { BarcodeScanner, canScan } from "./barcode-scanner";
import { DishFields, DishList, MealSummary } from "./dish-views";
import { FoodRow } from "./food-row";
import { EnergyRing, MacroMeters, NutritionFacts } from "./nutrition-facts";
import "./foods.css";

const form = "food-form";

/** Finds foods and logs them to a meal, or changes one that was logged. */
export function FoodDialog({
  goals,
  onDelete,
  ...props
}: {
  day: string;
  slot: Slot;
  entry: Meal | null;
  /** Entries to save as a meal, which is all the dialog then does. */
  keep?: Meal[];
  meals: Meal[];
  goals: NutritionGoals;
  onClose: () => void;
  onDelete: (entry: Meal) => void;
}) {
  const { entry, onClose } = props;
  const dialog = useFoodDialog({
    ...props,
    onDishSaved: (name) => toast(`${name} saved`),
  });
  const [deleting, setDeleting] = useState(false);
  const { view, draft, slot, pending, error, recipe, full } = dialog;
  const meal = (
    <Segmented
      aria-label="Meal"
      value={slot}
      onValueChange={dialog.setSlot}
      options={mealSlots.map((value) => ({ value, label: value }))}
    />
  );
  const alert = error && <p role="alert">{error}</p>;
  const submit = (label: string, disabled = false) => (
    <Button type="submit" form={form} disabled={pending || disabled}>
      {pending ? "Saving…" : label}
    </Button>
  );
  const back = (label: string) => (
    <Button variant="ghost" disabled={pending} onClick={dialog.back}>
      {label}
    </Button>
  );
  const frame = (content: ReactNode, footer: ReactNode) => (
    <Dialog
      title={dialog.title}
      pending={pending}
      onClose={onClose}
      className="food-dialog"
      footer={footer}
    >
      {content}
    </Dialog>
  );

  if (view.show === "own")
    return frame(
      <OwnFood
        draft={view.draft}
        onChange={dialog.changeFood}
        onDone={dialog.submitFood}
      />,
      <>
        {back("Back")}
        {submit("Continue")}
      </>,
    );

  if (view.show === "draft" && draft) {
    const { dish } = draft;
    return frame(
      <form
        id={form}
        className="food-portion"
        onSubmit={(e) => {
          e.preventDefault();
          dialog.submitDraft();
        }}
      >
        <DishFields
          draft={draft}
          goals={goals}
          onChange={dialog.setDraft}
          onAddFood={dialog.findFood}
          onOpenFood={dialog.openDraftFood}
        />
        {!deleting && alert}
        {deleting && dish && (
          <ConfirmDialog
            title={`Delete ${dish.content.name}?`}
            description="Foods already logged stay in your diary."
            confirmLabel="Delete"
            pending={pending}
            onClose={() => setDeleting(false)}
            onConfirm={() => dialog.deleteDish(dish, () => setDeleting(false))}
          >
            {alert}
          </ConfirmDialog>
        )}
      </form>,
      <>
        {dish && (
          <Button
            className="editor-remove"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              dialog.reset();
              setDeleting(true);
            }}
          >
            Delete
          </Button>
        )}
        {back("Cancel")}
        {submit("Save", !settleDraft(draft))}
      </>,
    );
  }

  if (view.show === "dish") {
    const { dish } = view;
    return frame(
      <form
        id={form}
        className="food-portion"
        onSubmit={(e) => {
          e.preventDefault();
          dialog.submitDish();
        }}
      >
        <MealSummary dish={dish} goals={goals} />
        <div className="portion-place">{meal}</div>
        {alert}
      </form>,
      <>
        <Button
          className="footer-start"
          variant="ghost"
          disabled={pending}
          onClick={() => dialog.editDish(dish)}
        >
          Edit
        </Button>
        {back("Back")}
        {submit(`Add to ${slot.toLowerCase()}`)}
      </>,
    );
  }

  if (view.show === "portion") {
    const { choice, index } = view;
    return frame(
      <form
        id={form}
        className="food-portion"
        onSubmit={(e) => {
          e.preventDefault();
          dialog.submitPortion();
        }}
      >
        <PortionFields
          choice={choice}
          goals={goals}
          onChange={dialog.measure}
          edit={
            recipe
              ? { label: "Recipe", run: () => dialog.editDish(recipe) }
              : { label: "Nutrition", run: dialog.correctFood }
          }
        />
        {!draft && (
          <div className="portion-place">
            {meal}
            {entry && (
              <DatePicker
                label="Date"
                max={todayKey()}
                value={dialog.day}
                onChange={dialog.setDay}
              />
            )}
          </div>
        )}
        {alert}
      </form>,
      <>
        {entry && (
          <Button
            className="editor-remove"
            variant="ghost"
            disabled={pending}
            onClick={() => onDelete(entry)}
          >
            Delete
          </Button>
        )}
        {back(entry ? "Cancel" : "Back")}
        {submit(
          entry || index !== undefined
            ? "Save"
            : `Add to ${draft ? draft.kind : slot.toLowerCase()}`,
          !choice.helping.quantity,
        )}
      </>,
    );
  }

  return frame(
    <FoodSearch
      text={dialog.text}
      onText={dialog.setText}
      past={dialog.past()}
      meal={!draft && meal}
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
      alert={full ? <p>This has the most foods it can hold.</p> : alert}
    />,
    <>
      <Button
        className="footer-start"
        variant="ghost"
        onClick={dialog.createFood}
      >
        Create food
      </Button>
      <span className="footer-note" role="status">
        {dialog.progress}
      </span>
      <Button disabled={pending} onClick={dialog.back}>
        Done
      </Button>
    </>,
  );
}

/** How many of each source's results show before asking for the rest. */
const brief = 6;
function FoodSearch({
  text,
  onText,
  past,
  saved,
  dishesFailed,
  meal,
  added,
  pending,
  onOpen,
  onAdd,
  alert,
}: {
  text: string;
  onText: (text: string) => void;
  past: Choice[];
  /** Saved meals and recipes that match the text, if there are any. */
  saved: (text: string) => ReactNode;
  /** Loads the saved ones again after that failed. */
  dishesFailed: false | (() => void);
  meal: ReactNode;
  added: Food | undefined;
  pending: boolean;
  onOpen: (choice: Choice) => void;
  onAdd: (choice: Choice) => void;
  alert: ReactNode;
}) {
  const [scanning, setScanning] = useState(false);
  const found = useFoodSearch(text);
  const dishes = found.scanned
    ? null
    : dishesFailed
      ? failed("saved meals and recipes", dishesFailed)
      : saved(found.text);
  return (
    <div className="food-search">
      <header>
        {meal}
        <div className="food-query">
          <SearchIcon size={16} aria-hidden="true" />
          <Input
            type="search"
            autoFocus
            aria-label="Search foods"
            placeholder="Food, brand or barcode"
            maxLength={80}
            autoComplete="off"
            enterKeyHint="search"
            value={text}
            onChange={(e) => onText(e.target.value)}
          />
          {canScan() && (
            <IconButton
              label="Scan barcode"
              aria-pressed={scanning}
              onClick={() => setScanning(!scanning)}
            >
              <BarcodeIcon />
            </IconButton>
          )}
        </div>
        {alert}
      </header>
      {scanning && (
        <BarcodeScanner
          onFound={(code) => {
            setScanning(false);
            onText(code);
          }}
        />
      )}
      <div aria-busy={found.settling}>
        {dishes}
        {searchParts(found, past, !!dishes).map((part) => {
          switch (part.show) {
            case "foods":
              return (
                <FoodList
                  // Another search starts from the short list again.
                  key={part.title + found.text}
                  title={part.title}
                  source={
                    part.source === "Open Food Facts" ? (
                      <a
                        href="https://openfoodfacts.org"
                        target="_blank"
                        rel="noreferrer"
                      >
                        {part.source}
                      </a>
                    ) : (
                      part.source
                    )
                  }
                  choices={part.choices}
                  added={added}
                  pending={pending}
                  onOpen={onOpen}
                  onAdd={onAdd}
                />
              );
            case "failure":
              return failed(part.what, part.retry);
            case "loading":
              return <FoodsLoading key={part.of} />;
            case "note":
              return (
                <p key="note" className="food-empty">
                  {part.text}
                </p>
              );
          }
        })}
      </div>
    </div>
  );
}
const failed = (what: string, onRetry: () => void) => (
  <p key={what} className="food-note" role="alert">
    Couldn’t search {what}.{" "}
    <button type="button" onClick={onRetry}>
      Try again
    </button>
  </p>
);
function FoodsLoading() {
  return (
    <div className="foods-loading" role="status" aria-label="Searching">
      <Skeleton />
      <Skeleton />
      <Skeleton />
    </div>
  );
}
function FoodList({
  title,
  source,
  choices,
  added,
  pending,
  onOpen,
  onAdd,
}: {
  title: string;
  source?: ReactNode;
  choices: Choice[];
  added: Food | undefined;
  pending: boolean;
  onOpen: (choice: Choice) => void;
  onAdd: (choice: Choice) => void;
}) {
  const [all, setAll] = useState(title === "Recent");
  return (
    <section className="food-list">
      <header>
        <h3>{title}</h3>
        {source && <small>{source}</small>}
      </header>
      <ul>
        {(all ? choices : choices.slice(0, brief)).map((choice, i) => (
          <FoodRow
            key={choice.food.food ?? i}
            name={choice.food.name}
            detail={describeChoice(choice)}
            amounts={helpingNutrients(choice.food, choice.helping)}
            added={choice.food === added}
            pending={pending}
            onOpen={() => onOpen(choice)}
            onAdd={() => onAdd(choice)}
          />
        ))}
      </ul>
      {!all && choices.length > brief && (
        <Button size="sm" variant="ghost" onClick={() => setAll(true)}>
          Show {choices.length - brief} more
        </Button>
      )}
    </section>
  );
}

function PortionFields({
  choice,
  goals,
  onChange,
  edit,
}: {
  choice: Choice;
  goals: NutritionGoals;
  onChange: (helping: Partial<Helping>) => void;
  /** Changes where the figures come from. */
  edit: { label: string; run: () => void };
}) {
  const { food, helping } = choice;
  const amounts = helpingNutrients(food, helping);
  const measures = measuresOf(choice);
  const fields = useRef<HTMLDivElement>(null);
  // The amount is what most often changes, so the arrow keys work on it right away.
  useEffect(() => {
    // The dialog takes focus itself, over two frames, when the pressed row leaves the page.
    const timer = setTimeout(
      () =>
        fields.current
          ?.querySelector<HTMLElement>("[type=range]")
          ?.focus({ preventScroll: true }),
      60,
    );
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <header className="portion-head">
        <h3>{food.name}</h3>
        <Button size="sm" variant="ghost" onClick={edit.run}>
          <PencilIcon size={14} />
          {edit.label}
        </Button>
        {food.brand && <p>{food.brand}</p>}
      </header>
      <div className="portion-nutrition">
        <EnergyRing amounts={amounts}>
          <strong>{energyText(amounts)}</strong>
          kcal
        </EnergyRing>
        <MacroMeters amounts={amounts} goals={goals} />
      </div>
      <div ref={fields}>
        <Amount
          // The slider's range belongs to the measure.
          key={helping.serving}
          label="Quantity"
          value={helping.quantity || undefined}
          onChange={(next) => onChange({ quantity: next ?? 0 })}
          {...quantityScale(choice)}
        >
          {weigh(food, helping)}
        </Amount>
      </div>
      {measures.length > 1 && (
        <div className="measures" role="group" aria-label="Measure">
          {measures.map(({ name, note, chosen, helping }) => (
            <button
              key={name}
              type="button"
              aria-pressed={chosen}
              onClick={() => onChange(helping)}
            >
              {name}
              {note && <small>{note}</small>}
            </button>
          ))}
        </div>
      )}
      <Disclosure title="All nutrients" className="portion-facts">
        <NutritionFacts amounts={amounts} goals={goals} />
      </Disclosure>
    </>
  );
}

/** A food typed in from a label, or corrections to one that was found. */
function OwnFood({
  draft,
  onChange,
  onDone,
}: {
  draft: FoodDraft;
  onChange: (draft: FoodDraft) => void;
  onDone: () => void;
}) {
  const { food, name, brand, per, size, amounts } = draft;
  const unit = draftUnit(draft);
  const row = (n: Nutrient) => (
    <label key={n.id}>
      <span>{n.label}</span>
      <FigureInput
        label={`${n.label} in ${n.unit}`}
        value={amounts[n.id]}
        max={100000}
        placeholder="—"
        required={n.id === "energy"}
        onChange={(value) =>
          onChange({ ...draft, amounts: { ...amounts, [n.id]: value } })
        }
      />
      <small>{n.unit}</small>
    </label>
  );
  return (
    <form
      id={form}
      className="own-food"
      onSubmit={(e) => {
        e.preventDefault();
        onDone();
      }}
    >
      <Input
        data-autofocus
        autoFocus
        aria-label="Name"
        variant="title"
        required
        pattern=".*\S.*"
        maxLength={200}
        placeholder="Food name"
        value={name}
        onChange={(e) => onChange({ ...draft, name: e.target.value })}
      />
      {!food && (
        <Segmented
          aria-label="Nutrition is for"
          value={per}
          onValueChange={(per) => onChange({ ...draft, per })}
          options={[
            { value: "serving", label: "Per serving" },
            { value: "100", label: `Per 100 ${unit}` },
          ]}
        />
      )}
      <div className="figure-rows">
        <label>
          <span>Brand</span>
          <input
            value={brand}
            maxLength={80}
            placeholder="Optional"
            onChange={(e) => onChange({ ...draft, brand: e.target.value })}
          />
        </label>
        {!food && per === "100" && (
          <label>
            <span>Serving size</span>
            <FigureInput
              label={`Serving size in ${unit}`}
              value={size}
              max={mostEaten}
              placeholder="—"
              onChange={(value) =>
                onChange({ ...draft, size: value || undefined })
              }
            />
            <small>{unit}</small>
          </label>
        )}
      </div>
      <fieldset>
        <legend>
          {food
            ? food.unit
              ? `Per 100 ${food.unit}`
              : "Per serving"
            : "Nutrition"}
        </legend>
        <div className="figure-rows">{labelNutrients.map(row)}</div>
      </fieldset>
      <div>
        {otherNutrients.map(({ group, nutrients }) => (
          <Disclosure key={group} title={group}>
            <div className="figure-rows">{nutrients.map(row)}</div>
          </Disclosure>
        ))}
      </div>
    </form>
  );
}
