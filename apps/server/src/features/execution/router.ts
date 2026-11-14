import { protectedProcedure } from "../../auth";
import { productHandler } from "../../lib/product-handler";
export const executionRouter = {
  get: protectedProcedure.execution.get.handler(({ context, input }) =>
    productHandler(() => context.execution.get(context.actor, input)),
  ),
  overview: protectedProcedure.execution.overview.handler(
    ({ context, input }) =>
      productHandler(() =>
        context.execution.overview(context.actor, input.organisationId),
      ),
  ),
  cancel: protectedProcedure.execution.cancel.handler(({ context, input }) =>
    productHandler(() => context.execution.cancel(context.actor, input)),
  ),
  continueCheckpoint: protectedProcedure.execution.continueCheckpoint.handler(
    ({ context, input }) =>
      productHandler(() =>
        context.execution.continueCheckpoint(context.actor, input),
      ),
  ),
};
