import type { QueryClient } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import { sessionQueryOptions } from "@/lib/session-cache";

export function sessionOptions(queryClient: QueryClient) {
  return sessionQueryOptions(queryClient, async (signal) => {
    const result = await authClient.getSession({
      fetchOptions: { signal, cache: "no-store" },
    });
    if (result.error)
      throw new Error("Couldn't verify your session. Please try again.");
    return result.data;
  });
}
export function getCachedSession(queryClient: QueryClient) {
  return queryClient.fetchQuery(sessionOptions(queryClient));
}

export const authEvents =
  typeof BroadcastChannel === "undefined"
    ? null
    : new BroadcastChannel("planar-auth");
export function notifyAccountChange() {
  authEvents?.postMessage("account-changed");
}
