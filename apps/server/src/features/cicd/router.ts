import { protectedProcedure } from "../../auth";
import { productHandler } from "../../lib/product-handler";
export const cicdRouter = {
  list: protectedProcedure.cicd.list.handler(({ context, input }) =>
    productHandler(() => context.cicd.list(context.actor, input)),
  ),
  get: protectedProcedure.cicd.get.handler(({ context, input }) =>
    productHandler(() => context.cicd.get(context.actor, input)),
  ),
  save: protectedProcedure.cicd.save.handler(({ context, input }) =>
    productHandler(() => context.cicd.save(context.actor, input)),
  ),
  remove: protectedProcedure.cicd.remove.handler(({ context, input }) =>
    productHandler(() => context.cicd.remove(context.actor, input)),
  ),
  runs: protectedProcedure.cicd.runs.handler(({ context, input }) =>
    productHandler(() => context.cicd.runs(context.actor, input)),
  ),
  run: protectedProcedure.cicd.run.handler(({ context, input }) =>
    productHandler(() => context.cicd.run(context.actor, input)),
  ),
  start: protectedProcedure.cicd.start.handler(({ context, input }) =>
    productHandler(() => context.cicd.start(context.actor, input)),
  ),
  deploy: protectedProcedure.cicd.deploy.handler(({ context, input }) =>
    productHandler(() => context.cicd.deploy(context.actor, input)),
  ),
};
