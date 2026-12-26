import { createFileRoute } from "@tanstack/react-router";
import { InsightsPage } from "@/features/wellness/insights-page";
export const Route = createFileRoute("/_authenticated/insights")({
  component: InsightsPage,
});
