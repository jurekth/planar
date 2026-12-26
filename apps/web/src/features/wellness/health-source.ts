import { useNavigate, useSearch } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useGoogleSource } from "@newfront/data/health-source";
import { authClient } from "@/lib/auth-client";

/** Google returns to the screen it was opened from with `google` once access was granted, or an `error`. */
type GoogleReturn = { google?: "linked"; error?: string };
export const googleReturn = (
  search: Record<string, unknown>,
): GoogleReturn => ({
  ...(search.google === "linked" && { google: "linked" }),
  ...(typeof search.error === "string" && { error: search.error }),
});
async function requestGoogleAccess() {
  const page = window.location.origin + window.location.pathname;
  const { error } = await authClient.linkSocial({
    provider: "google",
    callbackURL: page + "?google=linked",
    errorCallbackURL: page,
  });
  if (error) throw new Error(error.message);
}

/** Google Health for any one part of a screen, which is where Google returns to. */
export function useGoogleHealth() {
  const navigate = useNavigate();
  const granted = useSearch({ strict: false, select: ({ google }) => google });
  const refused = useSearch({ strict: false, select: ({ error }) => error });
  const access = useMutation({
    mutationFn: requestGoogleAccess,
    networkMode: "always",
  });
  return useGoogleSource({
    request: () => access.mutate(),
    opening: access.isPending,
    failed: access.isError,
    granted: !!granted,
    refused,
    settle: () =>
      void navigate({
        to: ".",
        search: (search) => ({
          ...search,
          google: undefined,
          error: undefined,
        }),
        replace: true,
      }),
  });
}
