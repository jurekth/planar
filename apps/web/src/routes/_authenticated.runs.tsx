import { createFileRoute } from "@tanstack/react-router";
import { RunsPage } from "@/features/automation/runs-page";

export const Route = createFileRoute("/_authenticated/runs")({
  component: RunsPage,
});
