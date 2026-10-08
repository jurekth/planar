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
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
