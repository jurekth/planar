import { queryOptions } from "@tanstack/react-query";
import { api } from "./client";

export function commitsQuery(owner: string, repo: string, ref: string) {
  return queryOptions({
    queryKey: ["commits", owner, repo, ref],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/repos/{owner}/{repo}/commits", {
        params: { path: { owner, repo }, query: { sha: ref, limit: 50, stat: true, verification: false, files: false } },
        signal,
      });
      if (!response.ok || error || !data) throw new Error(response.status === 404 ? `Branch ${ref} was not found.` : "Could not load commit history.");
      return data;
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function commitQuery(owner: string, repo: string, sha: string) {
  return queryOptions({
    queryKey: ["commit", owner, repo, sha],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/repos/{owner}/{repo}/git/commits/{sha}", {
        params: { path: { owner, repo, sha }, query: { stat: true, files: true, verification: false } },
        signal,
      });
      if (!response.ok || error || !data) throw new Error(response.status === 404 ? "Commit not found." : "Could not load this commit.");
      return data;
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function commitDiffQuery(owner: string, repo: string, sha: string) {
  return queryOptions({
    queryKey: ["commit-diff", owner, repo, sha],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/repos/{owner}/{repo}/git/commits/{sha}.{diffType}", {
        params: { path: { owner, repo, sha, diffType: "diff" } }, parseAs: "text", signal,
      });
      if (!response.ok || error || data == null) throw new Error(response.status === 404 ? "Commit diff not found." : "Could not load this diff.");
      return data;
    },
    staleTime: 30_000,
    retry: 1,
  });
}
