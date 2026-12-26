import type { RouterClient } from "@orpc/server";
import { publicProcedure, protectedProcedure as api } from "./auth";
export const appRouter = publicProcedure.router({
  data: {
    export: api.data.export.handler(async ({ context, input, errors }) => {
      const result = await context.exportPersonalData(context.actor.id, input);
      if (!result) throw errors.FORBIDDEN();
      return result;
    }),
  },
  workspaces: {
    bootstrap: api.workspaces.bootstrap.handler(({ context }) =>
      context.bootstrap(context.actor.id),
    ),
  },
  profile: {
    get: api.profile.get.handler(async ({ context, input, errors }) => {
      const result = await context.profileGet(context.actor.id, input);
      if (!result) throw errors.FORBIDDEN();
      return result;
    }),
    save: api.profile.save.handler(async ({ context, input, errors }) => {
      const result = await context.profileSave(context.actor.id, input);
      if (result === "forbidden") throw errors.FORBIDDEN();
      if (result === "extras-required") throw errors.EXTRAS_REQUIRED();
    }),
  },
  billing: {
    get: api.billing.get.handler(async ({ context, input, errors }) => {
      const result = await context.billingGet(context.actor.id, input);
      if (!result) throw errors.FORBIDDEN();
      return result;
    }),
    checkout: api.billing.checkout.handler(
      async ({ context, input, errors }) => {
        const result = await context.billingCheckout(context.actor.id, input);
        if (result === "forbidden") throw errors.FORBIDDEN();
        if (result === "unavailable") throw errors.BILLING_UNAVAILABLE();
        if (result === "already-active") throw errors.ALREADY_ACTIVE();
        return result;
      },
    ),
    manage: api.billing.manage.handler(async ({ context, input, errors }) => {
      const result = await context.billingManage(context.actor.id, input);
      if (result === "forbidden") throw errors.FORBIDDEN();
      if (result === "unavailable") throw errors.BILLING_UNAVAILABLE();
      if (result === "no-subscription") throw errors.NO_SUBSCRIPTION();
      return result;
    }),
  },
  foods: {
    search: api.foods.search.handler(({ context, input }) =>
      context.foodSearch(input.text),
    ),
    products: api.foods.products.handler(async ({ context, input, errors }) => {
      const result = await context.productSearch(input.text);
      if (result === "source-unavailable") throw errors.SOURCE_UNAVAILABLE();
      return result;
    }),
    product: api.foods.product.handler(async ({ context, input, errors }) => {
      const result = await context.productByBarcode(input.barcode);
      if (result === "source-unavailable") throw errors.SOURCE_UNAVAILABLE();
      return result;
    }),
  },
  records: {
    list: api.records.list.handler(({ context, input }) =>
      context.recordList(context.actor.id, input),
    ),
    save: api.records.save.handler(async ({ context, input, errors }) => {
      const result = await context.recordSave(context.actor.id, input);
      if (result === "forbidden") throw errors.FORBIDDEN();
      if (result === "conflict") throw errors.CONFLICT();
    }),
  },
  dishes: {
    list: api.dishes.list.handler(({ context, input }) =>
      context.dishList(context.actor.id, input),
    ),
    save: api.dishes.save.handler(async ({ context, input, errors }) => {
      const { workspaceId, ...change } = input;
      const result = await context.dishSave(context.actor.id, {
        workspaceId,
        changes: [change],
      });
      if (result === "forbidden") throw errors.FORBIDDEN();
      if (result === "conflict") throw errors.CONFLICT();
    }),
  },
  calendar: {
    list: api.calendar.list.handler(({ context, input }) =>
      context.calendarList(context.actor.id, input),
    ),
    save: api.calendar.save.handler(async ({ context, input, errors }) => {
      const result = await context.calendarSave(context.actor.id, input);
      if (result === "forbidden") throw errors.FORBIDDEN();
      if (result === "conflict") throw errors.CONFLICT();
    }),
  },
  todos: {
    list: api.todos.list.handler(({ context, input }) =>
      context.todoList(context.actor.id, input),
    ),
    save: api.todos.save.handler(async ({ context, input, errors }) => {
      const result = await context.todoSave(context.actor.id, input);
      if (result === "forbidden") throw errors.FORBIDDEN();
      if (result === "conflict") throw errors.CONFLICT();
    }),
  },
  projects: {
    list: api.projects.list.handler(({ context, input }) =>
      context.projectList(context.actor.id, input),
    ),
    save: api.projects.save.handler(async ({ context, input, errors }) => {
      const { workspaceId, ...change } = input;
      const result = await context.projectSave(context.actor.id, {
        workspaceId,
        changes: [change],
      });
      if (result === "forbidden") throw errors.FORBIDDEN();
      if (result === "conflict") throw errors.CONFLICT();
    }),
  },
  people: {
    list: api.people.list.handler(({ context, input }) =>
      context.personList(context.actor.id, input),
    ),
    save: api.people.save.handler(async ({ context, input, errors }) => {
      const { workspaceId, ...change } = input;
      const result = await context.personSave(context.actor.id, {
        workspaceId,
        changes: [change],
      });
      if (result === "forbidden") throw errors.FORBIDDEN();
      if (result === "conflict") throw errors.CONFLICT();
    }),
  },
  goals: {
    list: api.goals.list.handler(({ context, input }) =>
      context.goalList(context.actor.id, input),
    ),
    save: api.goals.save.handler(async ({ context, input, errors }) => {
      const { workspaceId, ...change } = input;
      const result = await context.goalSave(context.actor.id, {
        workspaceId,
        changes: [change],
      });
      if (result === "forbidden") throw errors.FORBIDDEN();
      if (result === "conflict") throw errors.CONFLICT();
    }),
  },
  notifications: {
    read: api.notifications.read.handler(({ context, input }) =>
      context.notificationsRead(context.actor.id, input),
    ),
    markRead: api.notifications.markRead.handler(
      async ({ context, input, errors }) => {
        const result = await context.notificationsMarkRead(
          context.actor.id,
          input,
        );
        if (result === "forbidden") throw errors.FORBIDDEN();
      },
    ),
  },
  health: {
    list: api.health.list.handler(async ({ context, input, errors }) => {
      const result = await context.healthList(context.actor.id, input);
      if (!result) throw errors.FORBIDDEN();
      return result;
    }),
    heart: api.health.heart.handler(({ context, input }) =>
      context.healthHeart(context.actor.id, input),
    ),
    sync: api.health.sync.handler(async ({ context, input, errors }) => {
      const result = await context.healthSync(context.actor.id, input);
      switch (result) {
        case "saved":
          return;
        case "forbidden":
          throw errors.FORBIDDEN();
        case "conflict":
          throw errors.CONFLICT();
        case "reconnect":
          throw errors.RECONNECT();
        case "permission":
          throw errors.PERMISSION();
        case "no-health-account":
          throw errors.NO_HEALTH_ACCOUNT();
        case "source-unavailable":
          throw errors.SOURCE_UNAVAILABLE();
      }
    }),
    disconnect: api.health.disconnect.handler(
      async ({ context, input, errors }) => {
        if (
          (await context.healthDisconnect(context.actor.id, input)) ===
          "forbidden"
        )
          throw errors.FORBIDDEN();
      },
    ),
  },
  timer: {
    get: api.timer.get.handler(({ context, input }) =>
      context.timerGet(context.actor.id, input),
    ),
    start: api.timer.start.handler(async ({ context, input, errors }) => {
      const result = await context.timerStart(context.actor.id, input);
      if (result === "forbidden") throw errors.FORBIDDEN();
      if (result === "conflict") throw errors.CONFLICT();
    }),
    adjust: api.timer.adjust.handler(async ({ context, input, errors }) => {
      const result = await context.timerAdjust(context.actor.id, input);
      if (result === "forbidden") throw errors.FORBIDDEN();
      if (result === "conflict") throw errors.CONFLICT();
      return result;
    }),
    stop: api.timer.stop.handler(async ({ context, input, errors }) => {
      const result = await context.timerStop(context.actor.id, input);
      if (result === "forbidden") throw errors.FORBIDDEN();
      if (result === "conflict") throw errors.CONFLICT();
      if (result === "full") throw errors.DAY_FULL();
    }),
  },
  tracker: {
    configure: api.tracker.configure.handler(
      async ({ context, input, errors }) => {
        const result = await context.configure(context.actor.id, input);
        if (result === "forbidden") throw errors.FORBIDDEN();
        if (result === "used") throw errors.IN_USE();
        if (result === "timing") throw errors.TIMING();
        if (result === "conflict") throw errors.CONFLICT();
      },
    ),
    list: api.tracker.list.handler(({ context, input }) =>
      context.list(context.actor.id, input),
    ),
    setEntry: api.tracker.setEntry.handler(
      async ({ context, input, errors }) => {
        const result = await context.setEntry(context.actor.id, input);
        if (result === "forbidden") throw errors.FORBIDDEN();
        if (result === "conflict") throw errors.CONFLICT();
      },
    ),
  },
});
export type AppRouterClient = RouterClient<typeof appRouter>;
