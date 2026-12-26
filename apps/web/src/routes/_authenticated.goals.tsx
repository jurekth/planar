import { createFileRoute } from "@tanstack/react-router";
import { GoalsPage } from "@/features/goals/goals-page";
export const Route = createFileRoute("/_authenticated/goals")({
  component: GoalsPage,
});
