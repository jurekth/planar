import { expo } from "@better-auth/expo";
import type { Db } from "@newfront/db";
import * as authSchema from "@newfront/db/schema/auth";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

export type AuthConfig = {
  baseURL: string;
  secret: string;
  trustedOrigins: string[];
  /** Where a failed Google connection returns when its own page is unknown. */
  errorURL: string;
  /** Grants access to health data. It is not a way to sign in. */
  google?: { clientId: string; clientSecret: string };
};

const healthScopes = [
  "activity_and_fitness",
  "health_metrics_and_measurements",
  "sleep",
].map(
  (name) => `https://www.googleapis.com/auth/googlehealth.${name}.readonly`,
);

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
    // Lets the phone app, which has no browser origin, sign in.
    plugins: [expo()],
    emailAndPassword: { enabled: true },
    socialProviders: config.google && {
      google: {
        ...config.google,
        scope: healthScopes,
        disableSignUp: true,
        // Google returns a refresh token only for offline access, and on a
        // repeated connection only after asking again.
        accessType: "offline",
        prompt: "select_account consent",
      },
    },
    account: {
      encryptOAuthTokens: true,
      accountLinking: {
        // The health account need not share the address used for Planar.
        allowDifferentEmails: true,
        disableImplicitLinking: true,
      },
    },
    // Linked accounts neither sign in nor hand their tokens to the browser.
    // Disconnecting goes through health.disconnect, which removes the data too.
    disabledPaths: [
      "/sign-in/social",
      "/get-access-token",
      "/refresh-token",
      "/account-info",
      "/unlink-account",
    ],
    onAPIError: { errorURL: config.errorURL },
    session: { cookieCache: { enabled: false } },
    advanced: {
      useSecureCookies: new URL(config.baseURL).protocol === "https:",
      defaultCookieAttributes: { sameSite: "lax", httpOnly: true },
    },
  });
}
export type Auth = ReturnType<typeof createAuth>;
