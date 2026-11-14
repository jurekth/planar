import { protectedProcedure } from "../../auth";
import { productHandler } from "../../lib/product-handler";
export const issueRouter = {
  setTags: protectedProcedure.issues.setTags.handler(({ context, input }) =>
    productHandler(() => context.issues.setTags(context.actor, input)),
  ),
  list: protectedProcedure.issues.list.handler(({ context, input }) =>
    productHandler(() => context.issues.list(context.actor, input)),
  ),
  get: protectedProcedure.issues.get.handler(({ context, input }) =>
    productHandler(() => context.issues.get(context.actor, input.issueId)),
  ),
  create: protectedProcedure.issues.create.handler(({ context, input }) =>
    productHandler(() => context.issues.create(context.actor, input)),
  ),
  update: protectedProcedure.issues.update.handler(({ context, input }) =>
    productHandler(() => context.issues.update(context.actor, input)),
  ),
  comment: protectedProcedure.issues.comment.handler(({ context, input }) =>
    productHandler(() => context.issues.comment(context.actor, input)),
  ),
};
