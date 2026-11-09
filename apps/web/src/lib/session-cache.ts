import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { Session } from "./auth-client";

export const sessionQueryKey = ["auth", "session"] as const;
export type SessionLoader = (signal: AbortSignal) => Promise<Session | null>;

export async function clearAccountData(queryClient: QueryClient) {
  const predicate = (query: { queryKey: readonly unknown[] }) =>
    query.queryKey[0] !== "auth";
  await queryClient.cancelQueries({ predicate });
  queryClient.removeQueries({ predicate });
}

export function sessionQueryOptions(
  queryClient: QueryClient,
  load: SessionLoader,
) {
  return queryOptions({
    queryKey: sessionQueryKey,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      try {
        const previous = queryClient.getQueryData<Session | null>(
          sessionQueryKey,
        );
        const session = await load(signal);
        if (previous?.user.id !== session?.user.id)
          await clearAccountData(queryClient);
        return session;
      } catch (error) {
        await clearAccountData(queryClient);
        throw error;
      }
    },
  });
}
