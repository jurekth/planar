import { protectedProcedure } from "../../auth";
import { productHandler } from "../../lib/product-handler";
export const repositoryRouter = {
  initialize: protectedProcedure.repositories.initialize.handler(
    ({ context, input }) =>
      productHandler(() =>
        context.repositories.initialize(context.actor, input.repoId),
      ),
  ),
  read: protectedProcedure.repositories.read.handler(({ context, input }) =>
    productHandler(() =>
      context.repositories.read(context.actor, input.repoId, input.query),
    ),
  ),
  list: protectedProcedure.repositories.list.handler(({ context, input }) =>
    productHandler(() =>
      context.repositories.list(
        context.actor,
        input.organisationId,
        input.teamId,
      ),
    ),
  ),
  get: protectedProcedure.repositories.get.handler(({ context, input }) =>
    productHandler(() => context.repositories.get(context.actor, input.repoId)),
  ),
  create: protectedProcedure.repositories.create.handler(({ context, input }) =>
    productHandler(() => context.repositories.create(context.actor, input)),
  ),
  retrySetup: protectedProcedure.repositories.retrySetup.handler(
    ({ context, input }) =>
      productHandler(() =>
        context.repositories.retrySetup(context.actor, input.repoId),
      ),
  ),
};
