import { createFileRoute } from "@tanstack/react-router";
import { WorkoutsPage } from "@/features/workouts/workouts-page";
import { daySearch } from "@/features/day/use-day";
export const Route = createFileRoute("/_authenticated/workouts")({
  validateSearch: daySearch,
  component: WorkoutsPage,
});
