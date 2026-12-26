import { createFileRoute } from "@tanstack/react-router";
import { PeoplePage } from "@/features/people/people-page";
export const Route = createFileRoute("/_authenticated/people")({
  validateSearch: (search): { person?: string } =>
    typeof search.person === "string" ? { person: search.person } : {},
  component: PeopleRoute,
});
function PeopleRoute() {
  const { person } = Route.useSearch();
  return <PeoplePage key={person} linked={person} />;
}
