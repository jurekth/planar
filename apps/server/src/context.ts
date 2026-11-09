import type { Auth } from "@newfront/auth";
import type { Actor } from "./lib/authorization";
import type { Services } from "./services";
import { UserIdSchema } from "@newfront/domain";

export type Context = Services & { actor: Actor | null };

export async function createContext(
  auth: Auth,
  services: Services,
  headers: Headers,
): Promise<Context> {
  const session = await auth.api.getSession({ headers });
  return {
    ...services,
    actor: session
      ? {
          id: UserIdSchema.parse(session.user.id),
          name: session.user.name,
          email: session.user.email,
          image: session.user.image ?? null,
        }
      : null,
  };
}
