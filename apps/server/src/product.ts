/**
 * Product operations the execution worker commits through. Workflow Actions
 * call these same implementations as `workflow:{runId}`, so issue rules,
 * history, audit and outbox events have one owner.
 */
export {
  createIssue,
  updateIssue,
  setIssueTags,
  commentOnIssue,
  findIssue,
  issueReference,
  issueSnapshot,
  issueSnapshotAt,
  type IssueWriter,
} from "./features/issues/mutations";
export { items as workspaceConfiguration } from "./features/automation/service";
export { recordEvent, type EventCause } from "./lib/commands";
export {
  admitRun,
  settleRun,
  type Admission,
  type AdmissionRequest,
} from "./features/execution/run-lifecycle";
export { lockWorkspace } from "./lib/product-store";
export { workspaceAccess } from "./lib/workspace-access";
export { ProductError } from "./lib/authorization";
