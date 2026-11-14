import { cicdRouter } from "./features/cicd/router";
import { automationRouter } from "./features/automation/router";
import { executionRouter } from "./features/execution";
import { issueRouter } from "./features/issues/router";
import { repositoryRouter } from "./features/repositories";
import type { RouterClient } from "@orpc/server";
import { publicProcedure } from "./auth";
import { workspaceRouter } from "./features/workspaces";

export const appRouter = publicProcedure.router({
  cicd: cicdRouter,
  automation: automationRouter,
  issues: issueRouter,
  execution: executionRouter,
  workspaces: workspaceRouter,
  repositories: repositoryRouter,
});
export type AppRouterClient = RouterClient<typeof appRouter>;
