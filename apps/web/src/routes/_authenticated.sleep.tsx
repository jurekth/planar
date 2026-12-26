import { createFileRoute } from "@tanstack/react-router";
import { SleepPage } from "@/features/wellness/sleep-page";
import { daySearch } from "@/features/day/use-day";
export const Route = createFileRoute("/_authenticated/sleep")({
  validateSearch: daySearch,
  component: SleepPage,
});
