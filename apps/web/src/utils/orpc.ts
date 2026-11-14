import type { AppRouterClient } from "@newfront/server/orpc";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { env } from "@newfront/env/web";

export const client: AppRouterClient = createORPCClient(
  new RPCLink({
    url: `${env.VITE_SERVER_URL ?? window.location.origin}/rpc`,
    fetch: (request, options) =>
      fetch(request, { ...options, credentials: "include" }),
  }),
);
export const orpc = createTanstackQueryUtils(client);
export type Bootstrap = Awaited<
  ReturnType<AppRouterClient["workspaces"]["bootstrap"]>
>;
export type Workspace = Bootstrap["memberships"][number];
export type Issue = Awaited<
  ReturnType<AppRouterClient["issues"]["get"]>
>["issue"];
export type Run = Awaited<
  ReturnType<AppRouterClient["execution"]["overview"]>
>["runs"][number];
