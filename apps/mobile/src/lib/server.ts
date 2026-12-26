import { expoClient } from "@better-auth/expo/client";
import { appOrigin } from "@newfront/api";
import { connect } from "@newfront/data/orpc";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { createAuthClient } from "better-auth/react";
import * as SecureStore from "expo-secure-store";
import Storage from "expo-sqlite/kv-store";
import { remind, undoable } from "../components/toast";

/** During development the USB cable carries this to the computer. */
export const serverUrl =
  process.env.EXPO_PUBLIC_SERVER_URL ?? "http://localhost:3000";

export const authClient = createAuthClient({
  baseURL: serverUrl,
  plugins: [
    expoClient({
      scheme: appOrigin.replace("://", ""),
      storagePrefix: "planar",
      storage: SecureStore,
    }),
  ],
});

/** The session comes from secure storage, not from the system's cookies. */
export const requestHeaders = async () => ({
  cookie: await authClient.getCookie(),
  "expo-origin": appOrigin,
});

connect({
  client: createORPCClient(
    new RPCLink({
      url: `${serverUrl}/rpc`,
      headers: requestHeaders,
      fetch: (request, options) =>
        fetch(request, { ...options, credentials: "omit" }),
    }),
  ),
  preferences: {
    get: (key) => Storage.getItemSync(key),
    set: (key, value) => Storage.setItemSync(key, value),
  },
  remind,
  undoable,
});
