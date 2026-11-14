import { cicdContract } from "./cicd";
import { automationContract } from "./automation";
import { executionContract } from "./execution";
import { issuesContract } from "./issues";
import { repositoriesContract } from "./repositories";
import { workspacesContract } from "./workspaces";
export const appContract = {
  cicd: cicdContract,
  automation: automationContract,
  workspaces: workspacesContract,
  repositories: repositoriesContract,
  issues: issuesContract,
  execution: executionContract,
};
export { authorizedContractBase } from "./base";
