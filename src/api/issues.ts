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

export async function createIssue(owner: string, repo: string, title: string, body: string) {
  const { data, error, response } = await api.POST("/repos/{owner}/{repo}/issues", {
    params: { path: { owner, repo } }, body: { title, body },
  });
  if (!response.ok || error || !data?.number) throw new Error("Could not create this issue.");
  return data;
}

export async function createIssueComment(owner: string, repo: string, index: number, body: string) {
  const { data, error, response } = await api.POST("/repos/{owner}/{repo}/issues/{index}/comments", {
    params: { path: { owner, repo, index } }, body: { body },
  });
  if (!response.ok || error || !data) throw new Error("Could not post this comment.");
  return data;
}

export async function setIssueState(owner: string, repo: string, index: number, state: IssueState) {
  const { data, error, response } = await api.PATCH("/repos/{owner}/{repo}/issues/{index}", {
    params: { path: { owner, repo, index } }, body: { state },
  });
  if (!response.ok || error || !data) throw new Error(`Could not ${state === "closed" ? "close" : "reopen"} this issue.`);
  return data;
}
