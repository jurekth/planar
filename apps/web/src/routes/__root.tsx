import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  Outlet,
  useRouter,
} from "@tanstack/react-router";
import { PageState, QueryFailure } from "@/components/page-state";
export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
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
