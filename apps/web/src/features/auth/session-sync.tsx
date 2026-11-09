import { useEffect } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { authEvents } from "./session";

/** Keep route auth checks alive on login and error screens as well as inside
 * the workspace. Verify the session before refreshing any account queries. */
export function SessionSync({
  queryClient,
  refreshRoutes,
}: {
  queryClient: QueryClient;
  refreshRoutes: () => Promise<void>;
}) {
  useEffect(() => {
    const refresh = () => {
      void refreshRoutes().then(() =>
        queryClient.invalidateQueries({ queryKey: ["account"] }),
      );
    };
    authEvents?.addEventListener("message", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      authEvents?.removeEventListener("message", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [queryClient, refreshRoutes]);
  return null;
}
