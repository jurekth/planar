import { createFileRoute } from "@tanstack/react-router";
import { CalendarPage } from "@/features/calendar/calendar-page";
import { daySearch } from "@/features/day/use-day";
export const Route = createFileRoute("/_authenticated/calendar")({
  validateSearch: daySearch,
  component: CalendarPage,
});
