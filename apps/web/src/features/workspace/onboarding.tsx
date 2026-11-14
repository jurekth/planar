import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/utils/orpc";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { SignOutButton } from "@/features/auth";
export function Onboarding({ userId, name }: { userId: string; name: string }) {
  const cache = useQueryClient(),
    key = useRef(crypto.randomUUID());
  const { mutate, isError, error } = useMutation({
    mutationFn: () =>
      client.workspaces.create({
        organisationName: `${name}'s workspace`.slice(0, 100),
        idempotencyKey: key.current,
      }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["account", userId] }),
  });
  const started = useRef(false);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      mutate();
    }
  }, [mutate]);
  return isError ? (
    <>
      <QueryFailure error={error} onRetry={() => mutate()} />
      <SignOutButton />
    </>
  ) : (
    <PageLoading label="Creating your personal workspace" />
  );
}
