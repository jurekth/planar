import { createFileRoute } from "@tanstack/react-router";
import { MealsPage } from "@/features/wellness/meals-page";
import { daySearch } from "@/features/day/use-day";
export const Route = createFileRoute("/_authenticated/meals")({
  validateSearch: daySearch,
  component: MealsPage,
});
