import { createFileRoute } from "@tanstack/react-router";
import { ConnectionsPage } from "@/features/wellness/connections-page";

export const Route = createFileRoute("/_authenticated/connections")({
  component: ConnectionsPage,
});
