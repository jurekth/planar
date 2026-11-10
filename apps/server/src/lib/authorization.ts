import type { UserId } from "@newfront/domain";

export type Actor = {
  id: UserId;
  name: string;
  email: string;
  image: string | null;
};
export class ProductError extends Error {
  constructor(
    readonly code:
      | "UNAUTHORIZED"
      | "FORBIDDEN"
      | "CONFLICT"
      | "STORAGE_UNAVAILABLE"
      | "NOT_FOUND"
      | "LIMIT_EXCEEDED"
      | "UNSUPPORTED_CONTENT",
  ) {
    super(code);
  }
}
export function requireActor(actor: Actor | null): Actor {
  if (!actor) throw new ProductError("UNAUTHORIZED");
  return actor;
}
