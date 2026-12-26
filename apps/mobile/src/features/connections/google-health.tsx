import {
  googleAction,
  useGoogleSource,
  type GoogleHealth,
} from "@newfront/data/health-source";
import { orpc } from "@newfront/data/orpc";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import { openAuthSessionAsync } from "expo-web-browser";
import type { ComponentProps, ReactNode } from "react";
import { Button, Problem } from "../../components/controls";
import { Text } from "../../components/text";
import { authClient, serverUrl } from "../../lib/server";

/**
 * Lets the user grant access in a browser over the app. It returns to an address of
 * the app, which in Expo Go is one of Expo Go's. Outside development the server trusts
 * only the app's own.
 */
async function requestGoogleAccess() {
  const page = Linking.createURL("connections");
  const { data, error } = await authClient.linkSocial({
    provider: "google",
    callbackURL: page,
    errorCallbackURL: page,
    disableRedirect: true,
  });
  if (error || !data.url) throw new Error("Couldn’t ask for access");
  // Goes through the server first, so that the browser holds what proves this
  // request was its own once Google returns.
  const entry =
    `${serverUrl}/api/auth/expo-authorization-proxy?` +
    new URLSearchParams({ authorizationURL: data.url }).toString();
  const result = await openAuthSessionAsync(entry, page);
  // Closing the browser decides nothing.
  if (result.type !== "success") return { granted: false };
  const refused = new URL(result.url).searchParams.get("error") ?? undefined;
  return { granted: !refused, refused };
}

/** Google Health for any one part of a screen. */
export function useGoogleHealth() {
  const cache = useQueryClient();
  const access = useMutation({
    mutationFn: requestGoogleAccess,
    networkMode: "always",
    onSuccess: () => cache.invalidateQueries({ queryKey: orpc.health.key() }),
  });
  return useGoogleSource({
    request: () => access.mutate(),
    opening: access.isPending,
    failed: access.isError,
    granted: !!access.data?.granted,
    refused: access.data?.refused,
    settle: access.reset,
  });
}

/** Connects Google Health, or imports from it once it is connected. */
export function GoogleHealthButton({
  google,
  label = "Connect Google Health",
  ...props
}: { google: GoogleHealth; label?: string } & Pick<
  ComponentProps<typeof Button>,
  "size" | "variant" | "disabled"
>) {
  const action = googleAction(google, label);
  return (
    <Button
      disabled={google.pending}
      {...props}
      label={action.label}
      onPress={action.run}
    />
  );
}

/** How connecting is going, or `children` while there is nothing to report. */
export function GoogleHealthNote({
  google,
  align,
  children,
}: {
  google: GoogleHealth;
  align?: "center";
  children: ReactNode;
}) {
  if (google.failure) return <Problem>{google.failure}</Problem>;
  return (
    <Text tone="muted" align={align} accessibilityLiveRegion="polite">
      {google.syncing ? "Importing the last 90 days…" : children}
    </Text>
  );
}
