import { createFileRoute } from "@tanstack/react-router";
import { IssuesPage } from "@/features/work";
export const Route = createFileRoute("/_authenticated/my-issues")({
  component: () => <IssuesPage mine />,
});
