import { orpc } from "@newfront/data/orpc";
import { useProfile } from "@newfront/data/profile";
import { ProductWorkspaceProvider } from "@newfront/data/workspace";
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { Failure, Loading } from "../components/controls";
import { NavigationProvider } from "../lib/navigation";
import { authClient } from "../lib/server";
import { chooseTheme } from "../lib/theme";
import { Shell } from "./shell/shell";

/** Everything behind the sign-in, for one account. */
export function Workspace() {
  const [queryClient] = useState(() => new QueryClient());
  // Coming back to the app counts as focusing it, which refreshes what is shown.
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) =>
      focusManager.setFocused(state === "active"),
    );
    return () => listener.remove();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <Bootstrap />
    </QueryClientProvider>
  );
}

function Bootstrap() {
  const { refetch: checkSession } = authClient.useSession();
  const workspace = useQuery(
    orpc.workspaces.bootstrap.queryOptions({ retry: false }),
  );
  const { error } = workspace;
  // The phone remembers a session even after the server ended it.
  const ended = !!error && "code" in error && error.code === "UNAUTHORIZED";
  useEffect(() => {
    if (ended) void checkSession();
  }, [ended, checkSession]);
  if (workspace.data)
    return (
      <ProductWorkspaceProvider value={workspace.data}>
        <ThemeSync />
        <NavigationProvider>
          <Shell />
        </NavigationProvider>
      </ProductWorkspaceProvider>
    );
  if (workspace.isPending) return <Loading label="Loading your workspace" />;
  return (
    <Failure
      title="Couldn’t load your workspace"
      onRetry={() => void workspace.refetch()}
    />
  );
}

function ThemeSync() {
  const accountTheme = useProfile().data?.theme;
  useEffect(() => {
    if (accountTheme) chooseTheme(accountTheme);
  }, [accountTheme]);
  return null;
}
