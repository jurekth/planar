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
  start: protectedProcedure.execution.start.handler(({ context, input }) =>
    productHandler(() => context.execution.start(context.actor, input)),
  ),
  cancel: protectedProcedure.execution.cancel.handler(({ context, input }) =>
    productHandler(() => context.execution.cancel(context.actor, input)),
  ),
  decideCheckpoint: protectedProcedure.execution.decideCheckpoint.handler(
    ({ context, input }) =>
      productHandler(() =>
        context.execution.decideCheckpoint(context.actor, input),
      ),
  ),
  submitScriptedResult:
    protectedProcedure.execution.submitScriptedResult.handler(
      ({ context, input }) =>
        productHandler(() =>
          context.execution.submitScriptedResult(context.actor, input),
        ),
    ),
};
