import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { client } from "@/utils/orpc";
import { sessionQueryKey } from "@/lib/session-cache";
import { useProductWorkspace } from "@/features/workspace";
import type { IssueId } from "@newfront/domain";
export function useProductQuery<T>(
  key: unknown[],
  load: (signal: AbortSignal) => Promise<T>,
  options: { refetchInterval?: (data: T | undefined) => number | false } = {},
) {
  const { identity, workspace } = useProductWorkspace(),
    cache = useQueryClient();
  return useQuery({
    queryKey: [
      "account",
      identity.id,
      workspace.organisation.id,
      "product",
      ...key,
    ],
    queryFn: async ({ signal }) => {
      const value = await load(signal);
      if (
        value &&
        typeof value === "object" &&
        "identityId" in value &&
        value.identityId !== identity.id
      ) {
        await cache.invalidateQueries({ queryKey: sessionQueryKey });
        throw new Error("Your account changed. Please try again.");
      }
      return value;
    },
    retry: false,
    refetchInterval: options.refetchInterval
      ? (query) => options.refetchInterval!(query.state.data)
      : undefined,
  });
}
export function useOverview() {
  const { workspace } = useProductWorkspace();
  return useProductQuery(["overview"], (signal) =>
    client.execution.overview(
      { organisationId: workspace.organisation.id },
      { signal },
    ),
  );
}
export function useIssues() {
  const { workspace } = useProductWorkspace();
  return useProductQuery(["issues"], (signal) =>
    client.issues.list(
      { organisationId: workspace.organisation.id },
      { signal },
    ),
  );
}
export function useIssue(issueId: IssueId) {
  return useProductQuery(["issue", issueId], (signal) =>
    client.issues.get({ issueId }, { signal }),
  );
}
export function useCommand() {
  const { identity } = useProductWorkspace(),
    cache = useQueryClient();
  const [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const busy = useRef(false),
    keys = useRef(new Map<string, string>());
  async function run<T>(
    request: string,
    perform: (key: string) => Promise<T>,
  ): Promise<T | undefined> {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    let key = keys.current.get(request);
    if (!key) {
      key = crypto.randomUUID();
      keys.current.set(request, key);
    }
    try {
      const result = await perform(key);
      keys.current.delete(request);
      await cache.invalidateQueries({ queryKey: ["account", identity.id] });
      return result;
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "The action could not finish. Please retry.",
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return { run, pending, error };
}

export function useConfiguration() {
  const { workspace } = useProductWorkspace();
  return useProductQuery(["configuration"], (signal) =>
    client.automation.list(
      { organisationId: workspace.organisation.id },
      { signal },
    ),
  );
}
export function useMembers() {
  const { workspace } = useProductWorkspace();
  return useProductQuery(["members"], (signal) =>
    client.workspaces.members(
      { organisationId: workspace.organisation.id },
      { signal },
    ),
  );
}
