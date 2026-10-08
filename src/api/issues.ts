import { queryOptions } from "@tanstack/react-query";
import { api } from "./client";

export type IssueState = "open" | "closed";

export function issuesQuery(owner: string, repo: string, state: IssueState) {
  return queryOptions({
    queryKey: ["issues", owner, repo, state],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/repos/{owner}/{repo}/issues", {
        params: { path: { owner, repo }, query: { state, type: "issues", limit: 50, sort: "recentupdate" } }, signal,
      });
      if (!response.ok || error || !data) throw new Error("Could not load issues.");
      return data;
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function issueQuery(owner: string, repo: string, index: number) {
  return queryOptions({
    queryKey: ["issue", owner, repo, index],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/repos/{owner}/{repo}/issues/{index}", {
        params: { path: { owner, repo, index } }, signal,
      });
      if (!response.ok || error || !data) throw new Error(response.status === 404 ? "Issue not found." : "Could not load this issue.");
      return data;
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function issueCommentsQuery(owner: string, repo: string, index: number) {
  return queryOptions({
    queryKey: ["issue-comments", owner, repo, index],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/repos/{owner}/{repo}/issues/{index}/comments", {
        params: { path: { owner, repo, index } }, signal,
      });
      if (!response.ok || error || !data) throw new Error("Could not load comments.");
      return data;
    },
    staleTime: 30_000,
    retry: 1,
  });
}
