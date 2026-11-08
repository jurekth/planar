import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/$owner/$repo/issues")({
  validateSearch: (search: Record<string, unknown>): { state?: "closed" } =>
    search.state === "closed" ? { state: "closed" } : {},
  component: () => <Outlet />,
});
