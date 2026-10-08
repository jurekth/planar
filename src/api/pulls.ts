import { queryOptions } from "@tanstack/react-query";
import { api } from "./client";

export type PullState = "open" | "closed";

export function pullsQuery(owner: string, repo: string, state: PullState) {
  return queryOptions({
    queryKey: ["pulls", owner, repo, state],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/repos/{owner}/{repo}/pulls", {
        params: { path: { owner, repo }, query: { state, sort: "recentupdate", limit: 50 } }, signal,
      });
      if (!response.ok || error || !data) throw new Error("Could not load pull requests.");
      return data.filter(pull => pull != null);
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function pullQuery(owner: string, repo: string, index: number) {
  return queryOptions({
    queryKey: ["pull", owner, repo, index],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/repos/{owner}/{repo}/pulls/{index}", {
        params: { path: { owner, repo, index } }, signal,
      });
      if (!response.ok || error || !data) throw new Error(response.status === 404 ? "Pull request not found." : "Could not load this pull request.");
      return data;
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function pullFilesQuery(owner: string, repo: string, index: number) {
  return queryOptions({
    queryKey: ["pull-files", owner, repo, index],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/repos/{owner}/{repo}/pulls/{index}/files", {
        params: { path: { owner, repo, index }, query: { limit: 50 } }, signal,
      });
      if (!response.ok || error || !data) throw new Error("Could not load changed files.");
      return data;
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function pullDiffQuery(owner: string, repo: string, index: number) {
  return queryOptions({
    queryKey: ["pull-diff", owner, repo, index],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/repos/{owner}/{repo}/pulls/{index}.{diffType}", {
        params: { path: { owner, repo, index, diffType: "diff" } }, parseAs: "text", signal,
      });
      if (!response.ok || error || data == null) throw new Error("Could not load this diff.");
      return data;
    },
    staleTime: 30_000,
    retry: 1,
  });
}
