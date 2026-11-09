import { ORPCError } from "@orpc/server";
import { ProductError } from "./authorization";
export async function productHandler<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof ProductError) throw new ORPCError(error.code);
    throw error;
  }
}
