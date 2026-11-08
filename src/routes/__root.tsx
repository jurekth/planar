import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  Outlet,
  retainSearchParams,
} from "@tanstack/react-router";
import { WorkspaceProvider } from "@/mocks/workspace-store";
import { SiteHeader } from "@/components/site-header";
import { PageLoading, PageState, QueryFailure } from "@/components/page-state";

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
    component: RootLayout,
    notFoundComponent: () => (
      <PageState
        kind="missing"
        title="Page not found"
        description="This address doesn't match a page in the demo."
      />
    ),
    errorComponent: ({ error, reset }) => (
      <QueryFailure
        error={error instanceof Error ? error : new Error("Unexpected error.")}
        onRetry={reset}
      />
    ),
  },
);

function RootLayout() {
  const { preview } = Route.useSearch();
  return (
    <WorkspaceProvider>
      <SiteHeader>
        <main id="main-content" tabIndex={-1}>
          {preview ? (
            <>
              <div className="list-toolbar">
                Visual state preview · {preview}
                <a className="ml-auto tab-pill" href={window.location.pathname}>
                  Return to live data
                </a>
              </div>
              {preview === "loading" ? (
                <PageLoading />
              ) : (
                <PageState
                  kind={preview === "error" ? "error" : "empty"}
                  title={
                    preview === "error"
                      ? "Couldn't load this view"
                      : "Nothing here yet"
                  }
                  description="Opt-in visual verification state. Live data remains available when preview mode is removed."
                />
              )}
            </>
          ) : (
            <Outlet />
          )}
        </main>
      </SiteHeader>
    </WorkspaceProvider>
  );
}
