import type { Db } from "@newfront/db";
import * as authSchema from "@newfront/db/schema/auth";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

export type AuthConfig = {
  baseURL: string;
  secret: string;
  trustedOrigins: string[];
};

export function createAuth(db: Db, config: AuthConfig) {
  return betterAuth({
    baseURL: config.baseURL,
    secret: config.secret,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: authSchema,
      transaction: true,
    }),
    trustedOrigins: config.trustedOrigins,
    emailAndPassword: { enabled: true },
    session: { cookieCache: { enabled: false } },
    advanced: {
      useSecureCookies: new URL(config.baseURL).protocol === "https:",
      defaultCookieAttributes: { sameSite: "lax", httpOnly: true },
    },
  });
}
export type Auth = ReturnType<typeof createAuth>;
