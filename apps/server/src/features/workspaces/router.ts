import { protectedProcedure } from "../../auth";
import { productHandler } from "../../lib/product-handler";
export const workspaceRouter = {
  bootstrap: protectedProcedure.workspaces.bootstrap.handler(({ context }) =>
    productHandler(() => context.workspaces.bootstrap(context.actor)),
  ),
  get: protectedProcedure.workspaces.get.handler(({ context, input }) =>
    productHandler(() =>
      context.workspaces.get(context.actor, input.organisationId),
    ),
  ),
  create: protectedProcedure.workspaces.create.handler(({ context, input }) =>
    productHandler(() => context.workspaces.create(context.actor, input)),
  ),
};
