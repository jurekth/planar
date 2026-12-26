import { connect } from "@newfront/data/orpc";
import { env } from "@newfront/env/web";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { remind, undoable } from "@/components/toast";

connect({
  client: createORPCClient(
    new RPCLink({
      url: `${env.VITE_SERVER_URL ?? window.location.origin}/rpc`,
      fetch: (request, options) =>
        fetch(request, { ...options, credentials: "include" }),
    }),
  ),
  preferences: {
    get: (key) => localStorage.getItem(key),
    set: (key, value) => localStorage.setItem(key, value),
  },
  remind,
  undoable,
});
