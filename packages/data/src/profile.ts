import { orpc } from "./orpc";
import { useProductWorkspace } from "./workspace";
import type { Profile, ThemeId } from "@newfront/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export function useProfile() {
  const { workspaceId } = useProductWorkspace();
  return useQuery(orpc.profile.get.queryOptions({ input: { workspaceId } }));
}
/** Changes part of the profile and keeps the rest. */
export function useProfileEditor(onSaved: () => void) {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const profile = useProfile().data;
  const save = useMutation(
    orpc.profile.save.mutationOptions({
      networkMode: "always",
      onSuccess: async () => {
        await cache.invalidateQueries({ queryKey: orpc.profile.get.key() });
        onSaved();
      },
    }),
  );
  return {
    profile,
    save(change: Partial<Profile>) {
      if (profile) save.mutate({ workspaceId, ...profile, ...change });
    },
    pending: save.isPending,
    error: save.isError
      ? "Couldn’t save. Check your connection and try again."
      : null,
  };
}

/** Saves the workspace theme and keeps the profile cache in sync. */
export function useSaveTheme(onError?: (message: string) => void) {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const queryKey = orpc.profile.get.queryOptions({
    input: { workspaceId },
  }).queryKey;
  const save = useMutation(
    orpc.profile.save.mutationOptions({
      networkMode: "always",
      onMutate: async (variables) => {
        await cache.cancelQueries({ queryKey });
        const previous = cache.getQueryData<Profile>(queryKey);
        if (previous)
          cache.setQueryData<Profile>(queryKey, {
            ...previous,
            theme: variables.theme,
          });
        return { previous };
      },
      onError: (error, _variables, context) => {
        if (context?.previous) cache.setQueryData(queryKey, context.previous);
        onError?.(
          error instanceof Error && error.message
            ? error.message
            : "Couldn’t save theme. Try again.",
        );
      },
      onSettled: async () => {
        await cache.invalidateQueries({ queryKey });
      },
    }),
  );
  return {
    save(theme: ThemeId) {
      const current = cache.getQueryData<Profile>(queryKey);
      if (!current) return;
      save.mutate({ workspaceId, ...current, theme });
    },
    pending: save.isPending,
  };
}
