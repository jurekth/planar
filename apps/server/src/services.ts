import type { Db } from "@newfront/db";
import type { GitStorage } from "@newfront/git";
import { WorkspaceRepository, WorkspaceService } from "./features/workspaces";
import {
  RepositoryRepository,
  RepositoryService,
} from "./features/repositories";

export function createServices(db: Db, storage: GitStorage) {
  return {
    workspaces: new WorkspaceService(new WorkspaceRepository(db)),
    repositories: new RepositoryService(new RepositoryRepository(db), storage),
  };
}
export type Services = ReturnType<typeof createServices>;
