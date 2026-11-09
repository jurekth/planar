import { env } from "@newfront/env/web";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: env.VITE_SERVER_URL ?? window.location.origin,
  fetchOptions: { credentials: "include", cache: "no-store" },
});
export type Session = typeof authClient.$Infer.Session;
