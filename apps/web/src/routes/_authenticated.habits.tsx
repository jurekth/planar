import { activityId } from "@newfront/domain";
import { createFileRoute } from "@tanstack/react-router";
import { daySearch, type DaySearch } from "@/features/day/use-day";
import { HabitsPage } from "@/features/dashboard/habits-page";

export const Route = createFileRoute("/_authenticated/habits")({
  validateSearch: (search): DaySearch & { habit?: string } => {
    const { data } = activityId.safeParse(search.habit);
    return data ? { ...daySearch(search), habit: data } : daySearch(search);
  },
  component: HabitsRoute,
});

function HabitsRoute() {
  const { habit } = Route.useSearch();
  return <HabitsPage habit={habit} />;
}
