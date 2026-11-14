import { protectedProcedure } from "../../auth";
import { productHandler } from "../../lib/product-handler";
export const repositoryRouter = {
  create: protectedProcedure.repositories.create.handler(({ context, input }) =>
    productHandler(() => context.repositories.create(context.actor, input)),
  ),
  setup: protectedProcedure.repositories.setup.handler(({ context, input }) =>
    productHandler(() =>
      context.repositories.setup(context.actor, input.repoId),
    ),
  ),
  read: protectedProcedure.repositories.read.handler(({ context, input }) =>
    productHandler(() =>
      context.repositories.read(context.actor, input.repoId, input.query),
    ),
  ),
  get: protectedProcedure.repositories.get.handler(({ context, input }) =>
    productHandler(() => context.repositories.get(context.actor, input.repoId)),
  ),
};
