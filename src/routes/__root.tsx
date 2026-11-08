import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { PageState, QueryFailure } from "@/components/page-state";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootLayout,
  notFoundComponent: () => <PageState kind="missing" title="Page not found" description="This address doesn't match a page in the demo." />,
  errorComponent: ({ error, reset }) => <QueryFailure error={error instanceof Error ? error : new Error("Unexpected error.")} onRetry={reset} />,
});

function RootLayout() {
  return <SiteHeader><main id="main-content" tabIndex={-1}><Outlet /></main></SiteHeader>;
}
