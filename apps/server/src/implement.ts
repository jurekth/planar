import { taskRouter } from "./features/tasks/router";
import { repositoryRouter } from "./features/repositories";
import type { RouterClient } from "@orpc/server";
import { publicProcedure } from "./auth";
import { workspaceRouter } from "./features/workspaces";

export const appRouter = publicProcedure.router({
  tasks: taskRouter,
  workspaces: workspaceRouter,
  repositories: repositoryRouter,
});
export type AppRouterClient = RouterClient<typeof appRouter>;
