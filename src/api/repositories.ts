import { queryOptions } from "@tanstack/react-query";
import { api } from "./client";

export function repositoryQuery(owner: string, repo: string) {
  return queryOptions({
    queryKey: ["repository", owner, repo],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/repos/{owner}/{repo}", {
        params: { path: { owner, repo } }, signal,
      });
      if (!response.ok || error || !data) {
        throw new Error(response.status === 404 ? "Repository not found." : "Could not load this repository.");
      }
      return data;
    },
    staleTime: 30_000,
    retry: 1,
  });
}
