import { createFileRoute } from "@tanstack/react-router";
import { HealthPage } from "@/features/wellness/health-page";
import { daySearch } from "@/features/day/use-day";
export const Route = createFileRoute("/_authenticated/health")({
  validateSearch: daySearch,
  component: HealthPage,
});
