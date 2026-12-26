import { orpc } from "./orpc";
import { useProductWorkspace } from "./workspace";
import {
  dishNutrients,
  recipeFood,
  type Dish,
  type DishContent,
} from "@newfront/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/** What the plus logs, in a few words. */
export function describeDish({ content }: Dish) {
  if (content.kind === "meal")
    return content.foods.map((food) => food.name).join(", ");
  const { servings } = content;
  return `Recipe · 1 of ${servings} serving${servings === 1 ? "" : "s"}`;
}
/** What the plus logs: a whole meal, or one serving of a recipe. */
export const dishAmounts = ({ id, content }: Dish) =>
  content.kind === "recipe"
    ? recipeFood(id, content).nutrients
    : dishNutrients(content);

const byName = (dishes: Dish[]) =>
  dishes.toSorted((a, b) => a.content.name.localeCompare(b.content.name));
/** Saved meals and recipes, by name. */
export function useDishes() {
  const { workspaceId } = useProductWorkspace();
  return useQuery(
    orpc.dishes.list.queryOptions({ input: { workspaceId }, select: byName }),
  );
}
/** Writes one saved meal or recipe and shows the result without loading them all again. */
export function useSaveDish() {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const queryKey = orpc.dishes.list.queryKey({ input: { workspaceId } });
  const save = useMutation(
    orpc.dishes.save.mutationOptions({
      networkMode: "always",
      onSuccess: (_, { id, version, next }) =>
        cache.setQueryData(queryKey, (dishes) => {
          const others = dishes?.filter((dish) => dish.id !== id);
          return next && others
            ? [...others, { id, version, content: next }]
            : others;
        }),
      onError: () => cache.invalidateQueries({ queryKey }),
    }),
  );
  return {
    /** Replaces one, adds one when `previous` is null, or deletes it for a null `next`. */
    write: (previous: Dish | null, next: DishContent | null) =>
      save.mutateAsync({
        workspaceId,
        id: previous?.id ?? crypto.randomUUID(),
        previous: previous?.version ?? null,
        version: crypto.randomUUID(),
        next,
      }),
    pending: save.isPending,
    error: !save.isError
      ? null
      : "code" in save.error && save.error.code === "CONFLICT"
        ? save.error.message
        : "Couldn’t save. Check your connection and try again.",
    reset: save.reset,
  };
}
