import { createFileRoute } from "@tanstack/react-router";
import { ActivityPage } from "@/features/work";
export const Route = createFileRoute("/_authenticated/activity")({
  component: ActivityPage,
});
