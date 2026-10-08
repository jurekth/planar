import { queryOptions } from "@tanstack/react-query";
import { api } from "./client";
import type { components } from "./schema";

export type RepositoryContent = components["schemas"]["ContentsResponse"];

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

export function contentsQuery(owner: string, repo: string, ref: string, path: string) {
  return queryOptions({
    queryKey: ["contents", owner, repo, ref, path],
    queryFn: async ({ signal }): Promise<RepositoryContent | RepositoryContent[]> => {
      const result = path
        ? await api.GET("/repos/{owner}/{repo}/contents/{filepath}", {
            params: { path: { owner, repo, filepath: path }, query: { ref } }, signal,
          })
        : await api.GET("/repos/{owner}/{repo}/contents", {
            params: { path: { owner, repo }, query: { ref } }, signal,
          });
      if (!result.response.ok || result.error || !result.data) {
        throw new Error(result.response.status === 404 ? `Path not found on ${ref}.` : "Could not load repository contents.");
      }
      // The file-path endpoint also returns directory arrays at runtime,
      // although Swagger documents only the single-file object response.
      return result.data;
    },
    staleTime: 30_000,
    retry: 1,
  });
}
