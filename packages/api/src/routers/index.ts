import { repositoriesContract } from "./repositories";
import { workspacesContract } from "./workspaces";
export const appContract = {
  workspaces: workspacesContract,
  repositories: repositoriesContract,
};
export { authorizedContractBase } from "./base";
