import { tasksContract } from "./tasks";
import { repositoriesContract } from "./repositories";
import { workspacesContract } from "./workspaces";
export const appContract = {
  workspaces: workspacesContract,
  repositories: repositoriesContract,
  tasks: tasksContract,
};
export { authorizedContractBase } from "./base";
