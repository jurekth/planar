import { lazy, Suspense } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, Outlet, useSearch } from "@tanstack/react-router";
import { sessionOptions } from "./session";
import { sessionQueryKey } from "@/lib/session-cache";
import { client, orpc } from "@/utils/orpc";
import { PageLoading, PageState, QueryFailure } from "@/components/page-state";
import { SiteHeader } from "@/components/site-header";
import {
  Onboarding,
  ProductWorkspaceProvider,
  useProductWorkspace,
} from "@/features/workspace";
import { useMockMode } from "@/mocks/mode";

const FixtureProvider = lazy(() =>
  import("@/mocks/workspace-store").then((module) => ({
    default: module.FixtureWorkspaceProvider,
  })),
);
const FixtureControls = lazy(() =>
  import("@/components/workspace-controls").then((module) => ({
    default: module.WorkspaceControls,
  })),
);
export function AuthenticatedLayout() {
  const queryClient = useQueryClient();
  const session = useQuery({
    ...sessionOptions(queryClient),
    refetchOnMount: false,
  });
  if (session.isError)
    return (
      <PageState
        kind="error"
        title="Couldn't check your session"
        description="Please retry to verify your account."
        onRetry={() => void session.refetch()}
      />
    );
  if (session.isPending) return <PageLoading label="Checking your session" />;
  if (!session.data)
    return (
      <Navigate to="/login" search={{ mock: undefined, preview: undefined }} />
    );
  return (
    <BootstrapLayout key={session.data.user.id} userId={session.data.user.id} />
  );
}
function BootstrapLayout({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const options = orpc.workspaces.bootstrap.queryOptions();
  const bootstrap = useQuery({
    ...options,
    queryKey: ["account", userId, ...options.queryKey],
    queryFn: async ({ signal }) => {
      const result = await client.workspaces.bootstrap(undefined, { signal });
      // Cookies may change in another tab after the route's session check.
      // Never cache a response under a different account's key.
      if (result.identity.id !== userId) {
        await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
        throw new Error("Your account changed. Please try again.");
      }
      return result;
    },
    retry: false,
  });
  if (bootstrap.isPending)
    return <PageLoading label="Loading your workspace" />;
  if (bootstrap.isError)
    return (
      <QueryFailure
        error={bootstrap.error}
        onRetry={() => void bootstrap.refetch()}
      />
    );
  if (!bootstrap.data.memberships.length) return <Onboarding userId={userId} />;
  return (
    <ProductWorkspaceProvider bootstrap={bootstrap.data}>
      <ProductShell />
    </ProductWorkspaceProvider>
  );
}
function ProductShell() {
  const mock = useMockMode();
  const { workspace } = useProductWorkspace();
  return (
    <SiteHeader>
      <main id="main-content" tabIndex={-1}>
        {mock ? (
          <Suspense fallback={<PageLoading />}>
            <FixtureProvider key={workspace.organisation.id}>
              <div className="sample-notice">
                Sample workspace · decisions and edits stay in this browser.{" "}
                <a href={window.location.pathname}>Exit sample views</a>
              </div>
              <FixtureControls />
              <ProductOutlet />
            </FixtureProvider>
          </Suspense>
        ) : (
          <ProductOutlet />
        )}
      </main>
    </SiteHeader>
  );
}
function ProductOutlet() {
  const { preview } = useSearch({ strict: false });
  const mock = useMockMode();
  if (mock && preview)
    return preview === "loading" ? (
      <PageLoading />
    ) : (
      <PageState
        kind={preview === "error" ? "error" : "empty"}
        title={
          preview === "error" ? "Couldn't load this view" : "Nothing here yet"
        }
        description="Sample visual state."
      />
    );
  return <Outlet />;
}
