import type { AppRouterClient } from "@newfront/server/orpc";
import {
  createTanstackQueryUtils,
  type RouterUtils,
} from "@orpc/tanstack-query";

export type Bootstrap = Awaited<
  ReturnType<AppRouterClient["workspaces"]["bootstrap"]>
>;

/** What each app does its own way. */
type Platform = {
  client: AppRouterClient;
  /** Remembers display choices on this device. */
  preferences: {
    get: (key: string) => string | null;
    set: (key: string, value: string) => void;
  };
  /** Announces something that needs attention soon. */
  remind: (message: string) => void;
  /** Tells what changed and offers to take it back. */
  undoable: (message: string, undo: () => void) => void;
};

export let platform: Platform;
export let client: AppRouterClient;
export let orpc: RouterUtils<AppRouterClient>;

/** Each app calls this once, before it renders anything. */
export function connect(app: Platform) {
  platform = app;
  client = app.client;
  orpc = createTanstackQueryUtils(app.client);
}
