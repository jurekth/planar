import { createFileRoute } from "@tanstack/react-router";
import { Catalogue } from "@/features/automation/catalogue";
export const Route = createFileRoute("/_authenticated/agents")({
  component: () => <Catalogue kind="agent" />,
});
