import { protectedProcedure } from "../../auth";
import { productHandler } from "../../lib/product-handler";
export const taskRouter = {
  list: protectedProcedure.tasks.list.handler(({ context, input }) =>
    productHandler(() => context.tasks.list(context.actor, input)),
  ),
  get: protectedProcedure.tasks.get.handler(({ context, input }) =>
    productHandler(() => context.tasks.get(context.actor, input.taskId)),
  ),
  create: protectedProcedure.tasks.create.handler(({ context, input }) =>
    productHandler(() => context.tasks.create(context.actor, input)),
  ),
  update: protectedProcedure.tasks.update.handler(({ context, input }) =>
    productHandler(() => context.tasks.update(context.actor, input)),
  ),
  comment: protectedProcedure.tasks.comment.handler(({ context, input }) =>
    productHandler(() => context.tasks.comment(context.actor, input)),
  ),
};
