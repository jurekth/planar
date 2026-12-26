import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, Outlet } from "@tanstack/react-router";
import { client, orpc } from "@newfront/data/orpc";
import { ProductWorkspaceProvider } from "@newfront/data/workspace";
import { sessionOptions } from "./session";
import { sessionQueryKey } from "@/lib/session-cache";
import { PageLoading, PageState, QueryFailure } from "@/components/page-state";
import { SiteHeader } from "@/components/site-header";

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
    <BootstrapLayout
      key={session.data.user.id}
      sessionUser={session.data.user}
    />
  );
}
function BootstrapLayout({
  sessionUser,
}: {
  sessionUser: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
  };
}) {
  const userId = sessionUser.id;
  const queryClient = useQueryClient();
  const options = orpc.workspaces.bootstrap.queryOptions();
  const bootstrap = useQuery({
    ...options,
    queryKey: ["account", userId, ...options.queryKey],
    queryFn: async ({ signal }) => {
      const result = await client.workspaces.bootstrap(undefined, { signal });
      // Cookies may change in another tab after the route's session check.
      // Never cache a response under a different account's key.
      if (result.userId !== userId) {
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
  return (
    <ProductWorkspaceProvider value={bootstrap.data}>
      <SiteHeader identity={sessionUser}>
        <main id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </SiteHeader>
    </ProductWorkspaceProvider>
  );
}
