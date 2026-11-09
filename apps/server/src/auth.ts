import { implement } from "@orpc/server";
import { appContract } from "@newfront/api";
import type { Context } from "./context";

export const publicProcedure = implement(appContract).$context<Context>();
export const protectedProcedure = publicProcedure.use(
  publicProcedure.middleware(async ({ context, next, errors }) => {
    if (!context.actor) throw errors.UNAUTHORIZED();
    return next({ context: { ...context, actor: context.actor } });
  }),
);
