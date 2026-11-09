import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  Outlet,
  retainSearchParams,
  useRouter,
} from "@tanstack/react-router";
import { PageState, QueryFailure } from "@/components/page-state";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    validateSearch: (
      search: Record<string, unknown>,
    ): { mock?: 1; preview?: "loading" | "empty" | "error" } => ({
      ...(String(search.mock) === "1" ? { mock: 1 as const } : {}),
      ...(["loading", "empty", "error"].includes(String(search.preview))
        ? { preview: search.preview as "loading" | "empty" | "error" }
        : {}),
    }),
    search: { middlewares: [retainSearchParams(["mock", "preview"])] },
    component: Outlet,
    notFoundComponent: () => (
      <PageState
        kind="missing"
        title="Page not found"
        description="This address doesn't match a page in Ayumi."
      />
    ),
    errorComponent: RootError,
  },
);

function RootError({ error }: { error: unknown }) {
  const router = useRouter();
  return (
    <QueryFailure
      error={error instanceof Error ? error : new Error("Unexpected error")}
      onRetry={() => void router.invalidate()}
    />
  );
}
