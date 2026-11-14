import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, Outlet } from "@tanstack/react-router";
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
  if (!session.data) return <Navigate to="/login" />;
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
  if (!bootstrap.data.memberships.length)
    return <Onboarding userId={userId} name={bootstrap.data.identity.name} />;
  return (
    <ProductWorkspaceProvider bootstrap={bootstrap.data}>
      <ProductShell />
    </ProductWorkspaceProvider>
  );
}
function ProductShell() {
  const { workspace } = useProductWorkspace();
  return (
    <SiteHeader>
      <main key={workspace.organisation.id} id="main-content" tabIndex={-1}>
        <Outlet />
      </main>
    </SiteHeader>
  );
}
