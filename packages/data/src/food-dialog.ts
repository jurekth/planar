import {
  maxDishFoods,
  recipeFood,
  serve,
  unserve,
  usualHelping,
  type Dish,
  type Food,
  type Helping,
  type MealContent,
} from "@newfront/domain";
import { useEffect, useState } from "react";
import { dayTitle, todayKey } from "./days";
import { draftOf, emptyDraft, settleDraft, type DishDraft } from "./dish-draft";
import { useDishes, useSaveDish } from "./dishes";
import { foodDraft, settleFood, type FoodDraft } from "./food-draft";
import { matches, pastFoods, usual, type Choice } from "./foods";
import { mealsAt, mealsOn, total, type Meal, type Slot } from "./nutrition";
import { recordId, useSaveRecord } from "./records";
import { amount } from "./vitals";

type View =
  | { show: "search" }
  /** `index` is set when it replaces one of the draft's foods. */
  | { show: "portion"; choice: Choice; index?: number }
  | { show: "own"; draft: FoodDraft; back: View }
  /** A saved meal. */
  | { show: "dish"; dish: Dish }
  /** The draft of a saved meal or recipe. */
  | { show: "draft" };
const search: View = { show: "search" };

/**
 * Finds foods and logs them to a meal, or changes one that was logged. While a
 * saved meal or recipe is put together, foods go to that draft instead.
 */
export function useFoodDialog({
  day: initialDay,
  slot: initialSlot,
  entry,
  keep,
  meals,
  onClose,
  onDishSaved,
}: {
  day: string;
  slot: Slot;
  entry: Meal | null;
  /** Entries to save as a meal, which is all the dialog then does. */
  keep?: Meal[];
  meals: Meal[];
  onClose: () => void;
  onDishSaved: (name: string) => void;
}) {
  const [day, setDay] = useState(initialDay);
  const [slot, setSlot] = useState(initialSlot);
  const [view, setView] = useState<View>(() =>
    entry
      ? { show: "portion", choice: unserve(entry.content) }
      : keep
        ? { show: "draft" }
        : search,
  );
  const [draft, setDraft] = useState<DishDraft | null>(() =>
    keep
      ? {
          ...emptyDraft,
          foods: keep.map(({ content: { name, nutrients, portion } }) => ({
            name,
            nutrients,
            portion,
          })),
        }
      : null,
  );
  const [text, setText] = useState("");
  /** The food or the ID of the saved meal or recipe just added. */
  const [added, setAdded] = useState<{ what: Food | string }>();
  useEffect(() => {
    const timer = setTimeout(() => setAdded(undefined), 1600);
    return () => clearTimeout(timer);
  }, [added]);
  const dishes = useDishes();
  const saveDish = useSaveDish();
  const record = useSaveRecord();
  const pending = record.pending || saveDish.pending;

  const recipes = new Map(
    (dishes.data ?? []).flatMap((dish) =>
      dish.content.kind === "recipe"
        ? [[recipeFood(dish.id, dish.content).food!, dish] as const]
        : [],
    ),
  );
  /** The recipe a portion is of, which is changed as a whole. */
  const recipe =
    view.show === "portion" && !entry && !draft && view.choice.food.food
      ? recipes.get(view.choice.food.food)
      : undefined;
  const full = !!draft && draft.foods.length >= maxDishFoods;

  function reset() {
    record.reset();
    saveDish.reset();
  }
  function go(next: View) {
    reset();
    setView(next);
  }
  // Failed writes leave the dialog open, where the error shows.
  const settle = (write: Promise<unknown>, onSaved: () => void) =>
    void write.then(onSaved, () => undefined);
  function log(
    { food, helping }: Choice,
    onSaved: () => void,
    index = draft?.foods.length ?? 0,
  ) {
    const served = serve(food, helping);
    if (draft) {
      setDraft({ ...draft, foods: draft.foods.toSpliced(index, 1, served) });
      return onSaved();
    }
    const content: MealContent = { kind: "meal", slot, ...served };
    settle(
      record.write(entry?.id ?? recordId(), entry, { day, content }),
      onSaved,
    );
  }
  function logDish({ id, content }: Dish, onSaved?: () => void) {
    const saved = () => {
      setAdded({ what: id });
      onSaved?.();
    };
    if (content.kind === "recipe")
      return log(usual(recipeFood(id, content)), saved);
    settle(
      record.add(
        day,
        content.foods.map((food) => ({ kind: "meal", slot, ...food })),
      ),
      saved,
    );
  }
  function edit(next: DishDraft) {
    setDraft(next);
    go({ show: "draft" });
  }
  function leaveDraft() {
    if (keep) return onClose();
    setDraft(null);
    setText("");
    go(search);
  }
  /** From a portion, to its food or to what lists it. */
  const afterPortion = (index?: number): View =>
    index === undefined ? search : { show: "draft" };

  const adding =
    day === todayKey() ? "Add food" : `Add food · ${dayTitle(day)}`;
  const collecting = draft && `Add to ${draft.name.trim() || draft.kind}`;
  function title() {
    switch (view.show) {
      case "own":
        return view.draft.food ? "Edit nutrition" : "Create food";
      case "draft":
        return draft && `${draft.dish ? "Edit" : "New"} ${draft.kind}`;
      case "dish":
        return adding;
      case "portion":
        return entry || view.index !== undefined
          ? "Edit food"
          : (collecting ?? adding);
      case "search":
        return collecting ?? adding;
    }
  }
  const eaten = total(mealsAt(mealsOn(meals, day), slot), "energy");

  return {
    day,
    setDay,
    slot,
    setSlot,
    view,
    title: title() ?? adding,
    draft,
    setDraft,
    text,
    setText,
    pending,
    error: record.error ?? saveDish.error,
    reset,
    /** The draft can't hold another food. */
    full,
    addedFood: typeof added?.what === "object" ? added.what : undefined,
    addedDish: typeof added?.what === "string" ? added.what : undefined,
    /** What the meal or the draft holds so far. */
    progress: draft
      ? `${draft.foods.length} food${draft.foods.length === 1 ? "" : "s"}`
      : eaten !== undefined
        ? `${slot} · ${amount(eaten, "kcal")}`
        : null,
    past: () => pastFoods(meals, slot, new Set(recipes.keys())),
    dishes: {
      failed: !draft && dishes.isError && !dishes.data,
      retry: () => void dishes.refetch(),
      /** Those that match what is typed. Absent where none can be chosen. */
      matching(typed: string) {
        if (draft || !dishes.data) return undefined;
        const found = dishes.data.filter(
          ({ content }) => !typed || matches(content, typed),
        );
        return typed && !found.length ? undefined : found;
      },
    },
    /** One step back, and out of the dialog from the first. */
    back() {
      switch (view.show) {
        case "own":
          return go(view.back);
        case "dish":
          return go(search);
        case "draft":
          return leaveDraft();
        case "portion":
          return entry ? onClose() : go(afterPortion(view.index));
        case "search":
          return draft ? go({ show: "draft" }) : onClose();
      }
    },

    // Searching
    open: (choice: Choice) => go({ show: "portion", choice }),
    add: (choice: Choice) => log(choice, () => setAdded({ what: choice.food })),
    openDish: (dish: Dish) =>
      go(
        dish.content.kind === "recipe"
          ? {
              show: "portion",
              choice: usual(recipeFood(dish.id, dish.content)),
            }
          : { show: "dish", dish },
      ),
    addDish: (dish: Dish) => logDish(dish),
    newDish: () => edit(emptyDraft),
    createFood: () =>
      go({ show: "own", draft: foodDraft(null, text), back: search }),

    // A portion
    recipe,
    editDish: (dish: Dish) => edit(draftOf(dish)),
    measure(helping: Partial<Helping>) {
      if (view.show !== "portion") return;
      const { choice } = view;
      setView({
        ...view,
        choice: { ...choice, helping: { ...choice.helping, ...helping } },
      });
    },
    correctFood() {
      if (view.show === "portion")
        go({
          show: "own",
          draft: foodDraft(view.choice.food, text),
          back: view,
        });
    },
    submitPortion() {
      if (view.show !== "portion") return;
      const { choice, index } = view;
      if (pending || !choice.helping.quantity) return;
      log(
        choice,
        entry
          ? onClose
          : () => {
              setAdded({ what: recipe?.id ?? choice.food });
              setText("");
              go(afterPortion(index));
            },
        index,
      );
    },

    // The user's own figures
    changeFood(food: FoodDraft) {
      if (view.show === "own") setView({ ...view, draft: food });
    },
    submitFood() {
      if (view.show !== "own") return;
      const food = settleFood(view.draft);
      const before = view.draft.food;
      const back = view.back.show === "portion" ? view.back : undefined;
      go({
        show: "portion",
        index: back?.index,
        choice: {
          food,
          helping:
            back && before?.unit === food.unit
              ? back.choice.helping
              : usualHelping(food),
        },
      });
    },

    // A saved meal
    submitDish() {
      if (view.show === "dish" && !pending)
        logDish(view.dish, () => go(search));
    },

    // The draft of a saved meal or recipe
    findFood() {
      setText("");
      go(search);
    },
    openDraftFood(index: number) {
      if (draft)
        go({ show: "portion", index, choice: unserve(draft.foods[index]!) });
    },
    submitDraft() {
      const content = draft && settleDraft(draft);
      if (pending || !content) return;
      settle(saveDish.write(draft.dish, content), () => {
        onDishSaved(content.name);
        leaveDraft();
      });
    },
    deleteDish(dish: Dish, onDeleted: () => void) {
      settle(saveDish.write(dish, null), () => {
        onDeleted();
        leaveDraft();
      });
    },
  };
}
export type FoodDialogState = ReturnType<typeof useFoodDialog>;
