import type { HealthSource } from "@newfront/domain";
import { isDefinedError } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useHealth } from "./health";
import { orpc } from "./orpc";
import { useProductWorkspace } from "./workspace";

const linkFailures: Record<string, string> = {
  access_denied: "Google access wasn’t granted.",
  account_already_linked_to_different_user:
    "Another Planar account uses this Google account.",
};

/** Keeps one source's state together: its requests and what they last reported. */
export function useSource(source: HealthSource) {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const options = {
    networkMode: "always",
    // A failed first sync still leaves Google linked, so this runs either way.
    onSettled: () =>
      Promise.all([
        cache.invalidateQueries({ queryKey: orpc.health.list.key() }),
        cache.invalidateQueries({ queryKey: orpc.health.heart.key() }),
        cache.invalidateQueries({ queryKey: orpc.records.list.key() }),
      ]),
  } as const;
  const sync = useMutation(orpc.health.sync.mutationOptions(options));
  const disconnect = useMutation(
    orpc.health.disconnect.mutationOptions(options),
  );
  return {
    pending: sync.isPending || disconnect.isPending,
    syncing: sync.isPending,
    disconnecting: disconnect.isPending,
    failure: disconnect.isError
      ? "Couldn’t disconnect. Try again."
      : sync.isError
        ? isDefinedError(sync.error)
          ? sync.error.message
          : "Couldn’t sync. Try again."
        : undefined,
    /** Only granting access again can fix the last sync. */
    needsAccess:
      isDefinedError(sync.error) &&
      (sync.error.code === "RECONNECT" || sync.error.code === "PERMISSION"),
    sync() {
      disconnect.reset();
      sync.mutate({
        workspaceId,
        source,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
    },
    disconnect() {
      sync.reset();
      disconnect.mutate({ workspaceId, source });
    },
  };
}

/**
 * Google Health with its sign-in, for any one part of a screen. The first import
 * starts by itself once access was granted. Each app asks for access its own way.
 */
export function useGoogleSource(access: {
  request: () => void;
  /** Google is being opened. */
  opening: boolean;
  /** Google couldn't be opened. */
  failed: boolean;
  /** The outcome Google reported, until it is settled by the next action. */
  granted: boolean;
  refused?: string;
  settle: () => void;
}) {
  const { data } = useHealth();
  const source = useSource("google");
  const linked = data?.google === "linked";
  const act = (action: () => void) => {
    access.settle();
    action();
  };
  const arrived = access.granted && linked;
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current === arrived) return;
    handled.current = arrived;
    if (arrived) act(source.sync);
  });
  return {
    ...source,
    /** Whether this server can connect to Google. */
    available: !!data && data.google !== "unavailable",
    linked,
    pending: source.pending || access.opening,
    opening: access.opening,
    failure:
      source.failure ??
      (access.failed
        ? "Couldn’t reach Google. Try again."
        : access.refused
          ? (linkFailures[access.refused] ??
            "Google Health wasn’t connected. Try again.")
          : undefined),
    connect: access.request,
    sync: () => act(source.sync),
    disconnect: () => act(source.disconnect),
  };
}
export type GoogleHealth = ReturnType<typeof useGoogleSource>;

/** What the button for Google Health does and says, given its name while unconnected. */
export function googleAction(google: GoogleHealth, connect: string) {
  if (!google.linked || google.needsAccess)
    return {
      label: google.opening
        ? "Opening Google…"
        : google.linked
          ? "Reconnect"
          : connect,
      run: google.connect,
    };
  return {
    label: google.syncing ? "Syncing…" : "Sync now",
    run: google.sync,
  };
}

const syncTime = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
/** Both sources as Connections lists them. */
export function useSources(google: GoogleHealth) {
  const demo = useSource("demo");
  const { data } = useHealth();
  const source = data?.connection?.provider;
  const count = data?.readings.length;
  const synced =
    data?.connection &&
    `Synced ${syncTime.format(new Date(data.connection.syncedAt))}`;
  return {
    /** One source is changed at a time. */
    pending: demo.pending || google.pending,
    google: google.available && {
      label: "Google Health",
      failure: google.failure,
      status: google.syncing
        ? "Importing the last 90 days…"
        : source === "google"
          ? count
            ? `${count} days of readings · ${synced}`
            : `No readings found. Check the Google Health app. · ${synced}`
          : undefined,
      description:
        "Workouts, steps, active time, sleep and heart rate." +
        (source === "demo" ? " Replaces demo data." : ""),
      connected: google.linked,
      disconnecting: google.disconnecting,
      disconnect: google.disconnect,
    },
    /** Demo data never replaces real readings. */
    demo: source !== "google" && {
      label: "Demo Health",
      failure: demo.failure,
      status:
        source === "demo"
          ? `${count} days of sample readings · ${synced}`
          : undefined,
      description:
        "Sample sleep, activity, workouts, meals and clinical results.",
      connected: source === "demo",
      disconnecting: demo.disconnecting,
      disconnect: demo.disconnect,
      action: {
        label: demo.syncing
          ? "Syncing…"
          : source === "demo"
            ? "Sync now"
            : "Connect",
        run: demo.sync,
      },
    },
  };
}
