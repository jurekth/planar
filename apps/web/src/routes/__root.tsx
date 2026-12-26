import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  Outlet,
  useRouter,
} from "@tanstack/react-router";
import { PageState, QueryFailure } from "@/components/page-state";
import { NextHero } from "@/features/landing/next-hero";
export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    component: Root,
    notFoundComponent: () => (
      <PageState
        kind="missing"
        title="Page not found"
        description="This address doesn't match a page in Planar."
      />
    ),
    errorComponent: RootError,
  },
);
function Root() {
  return (
    <>
      <Outlet />
      {import.meta.env.DEV && <NextHero />}
    </>
  );
}
function RootError({ error }: { error: unknown }) {
  const router = useRouter();
  return (
    <QueryFailure
      error={error instanceof Error ? error : new Error("Unexpected error")}
      onRetry={() => void router.invalidate()}
    />
  );
}
