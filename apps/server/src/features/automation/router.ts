import { protectedProcedure } from "../../auth";
import { productHandler } from "../../lib/product-handler";
export const automationRouter = {
  list: protectedProcedure.automation.list.handler(({ context, input }) =>
    productHandler(() => context.automation.list(context.actor, input)),
  ),
  save: protectedProcedure.automation.save.handler(({ context, input }) =>
    productHandler(() => context.automation.save(context.actor, input)),
  ),
  remove: protectedProcedure.automation.remove.handler(({ context, input }) =>
    productHandler(() => context.automation.remove(context.actor, input)),
  ),
  validate: protectedProcedure.automation.validate.handler(
    ({ context, input }) =>
      productHandler(() => context.automation.validate(context.actor, input)),
  ),
  publish: protectedProcedure.automation.publish.handler(({ context, input }) =>
    productHandler(() => context.automation.publish(context.actor, input)),
  ),
  history: protectedProcedure.automation.history.handler(({ context, input }) =>
    productHandler(() => context.automation.history(context.actor, input)),
  ),
  restore: protectedProcedure.automation.restore.handler(({ context, input }) =>
    productHandler(() => context.automation.restore(context.actor, input)),
  ),
  invoke: protectedProcedure.automation.invoke.handler(({ context, input }) =>
    productHandler(() => context.automation.invoke(context.actor, input)),
  ),
  dryRun: protectedProcedure.automation.dryRun.handler(({ context, input }) =>
    productHandler(() => context.automation.dryRun(context.actor, input)),
  ),
  tagFlow: protectedProcedure.automation.tagFlow.handler(({ context, input }) =>
    productHandler(() => context.automation.tagFlow(context.actor, input)),
  ),
  defaults: protectedProcedure.automation.defaults.handler(
    ({ context, input }) =>
      productHandler(() => context.automation.defaults(context.actor, input)),
  ),
  resetDefaults: protectedProcedure.automation.resetDefaults.handler(
    ({ context, input }) =>
      productHandler(() =>
        context.automation.resetDefaults(context.actor, input),
      ),
  ),
};
