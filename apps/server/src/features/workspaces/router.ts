import { protectedProcedure } from "../../auth";
import { productHandler } from "../../lib/product-handler";
export const workspaceRouter = {
  members: protectedProcedure.workspaces.members.handler(({ context, input }) =>
    productHandler(() =>
      context.workspaces.members(context.actor, input.organisationId),
    ),
  ),
  rename: protectedProcedure.workspaces.rename.handler(({ context, input }) =>
    productHandler(() => context.workspaces.rename(context.actor, input)),
  ),
  setMember: protectedProcedure.workspaces.setMember.handler(
    ({ context, input }) =>
      productHandler(() => context.workspaces.setMember(context.actor, input)),
  ),
  removeMember: protectedProcedure.workspaces.removeMember.handler(
    ({ context, input }) =>
      productHandler(() =>
        context.workspaces.removeMember(context.actor, input),
      ),
  ),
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
