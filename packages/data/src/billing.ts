import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "./orpc";
import { useProductWorkspace } from "./workspace";

export function useBilling() {
  const { workspaceId } = useProductWorkspace();
  return useQuery(orpc.billing.get.queryOptions({ input: { workspaceId } }));
}

/** Starts Optional Extras checkout ($25/year) or activates local dev extras. */
export function useStartCheckout(callbacks?: {
  onUrl?: (url: string) => void;
  onActivated?: () => void;
}) {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const mutation = useMutation(
    orpc.billing.checkout.mutationOptions({
      networkMode: "always",
      onSuccess: async (result) => {
        if (result.url) {
          callbacks?.onUrl?.(result.url);
          return;
        }
        await Promise.all([
          cache.invalidateQueries({ queryKey: orpc.billing.get.key() }),
          cache.invalidateQueries({ queryKey: orpc.profile.get.key() }),
        ]);
        if (result.activated) callbacks?.onActivated?.();
      },
    }),
  );
  return {
    start: () => mutation.mutate({ workspaceId }),
    pending: mutation.isPending,
    error: mutation.isError
      ? mutation.error instanceof Error && mutation.error.message
        ? mutation.error.message
        : "Couldn’t start checkout. Try again."
      : null,
  };
}

/** Opens the billing portal (Stripe) or cancels local dev extras. */
export function useManageBilling(callbacks?: {
  onUrl?: (url: string) => void;
  onCanceled?: () => void;
}) {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const mutation = useMutation(
    orpc.billing.manage.mutationOptions({
      networkMode: "always",
      onSuccess: async (result) => {
        if (result.url) {
          callbacks?.onUrl?.(result.url);
          return;
        }
        await Promise.all([
          cache.invalidateQueries({ queryKey: orpc.billing.get.key() }),
          cache.invalidateQueries({ queryKey: orpc.profile.get.key() }),
        ]);
        if (result.canceled) callbacks?.onCanceled?.();
      },
    }),
  );
  return {
    manage: () => mutation.mutate({ workspaceId }),
    pending: mutation.isPending,
    error: mutation.isError
      ? mutation.error instanceof Error && mutation.error.message
        ? mutation.error.message
        : "Couldn’t update your plan. Try again."
      : null,
  };
}
