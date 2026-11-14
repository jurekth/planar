import { CiCdService } from "./features/cicd/service";
import { AutomationService } from "./features/automation/service";
import { ExecutionService } from "./features/execution";
import { IssueRepository } from "./features/issues/repository";
import { IssueService } from "./features/issues/service";
import type { Db } from "@newfront/db";
import type { GitStorage } from "@newfront/git";
import { WorkspaceRepository, WorkspaceService } from "./features/workspaces";
import {
  RepositoryRepository,
  RepositoryService,
} from "./features/repositories";

export function createServices(db: Db, storage: GitStorage) {
  const repositories = new RepositoryService(
    new RepositoryRepository(db),
    storage,
  );
  return {
    cicd: new CiCdService(db),
    automation: new AutomationService(db),
    execution: new ExecutionService(db, repositories),
    issues: new IssueService(new IssueRepository(db)),
    workspaces: new WorkspaceService(new WorkspaceRepository(db)),
    repositories,
  };
}
export type Services = ReturnType<typeof createServices>;
