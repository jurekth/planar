/** Frontend contract. New domain data has no backend endpoints yet. */
export type WorkspaceRole = "Admin" | "Member" | "Viewer";
export type ApproverRole = "Security approver" | "Release approver";
export type Member = {
  id: string;
  name: string;
  role: WorkspaceRole;
  approverRoles: ApproverRole[];
  teamIds: string[];
};
export type Team = {
  id: string;
  name: string;
  policyId: string;
  repos: string[];
  agents: string[];
  notifyOnFailure: boolean;
};
export type Approver = { kind: "person" | "team" | "role"; id: string };
export type Approval = { memberId: string; at: string };
export type Policy = {
  id: string;
  name: string;
  planApproval: boolean;
  reviewRequired: boolean;
  requiredCount: number;
  requiredRoles: ApproverRole[];
  allowBulk: boolean;
  productionApproval: boolean;
};
export type Routing = {
  ownerId?: string;
  eligible: Approver[];
  slaHours: number;
};
export type Origin = {
  kind: "human" | "automation" | "event" | "schedule";
  automationId?: string;
  workflowId?: string;
  runId?: string;
  nodeId?: string;
  summary: string;
};
export type Activity = {
  id: string;
  actorId: string;
  actorKind: "human" | "agent";
  body: string;
  at: string;
  parentId?: string;
  targetId: string;
};
export type DecisionOption = { id: string; label: string; description: string };
export type AttentionItem = {
  decisionOptions?: DecisionOption[];
  selectedOptionId?: string;
  response?: string;
  id: string;
  title: string;
  teamId: string;
  type: "plan" | "decision" | "review" | "deploy";
  routing: Routing;
  policyId: string;
  approvals: Approval[];
  createdAt: string;
  origin: Origin;
  status: "waiting" | "approved" | "changes requested" | "canceled";
  risk: "low" | "high";
  evidence: string;
  viewers: string[];
  step?: { name: string; index: number; total: number };
};
export type Trigger =
  | {
      type: "issue";
      event: "created" | "labeled" | "assigned" | "status";
      issueType?: string;
      label?: string;
      priority?: string;
      teamId?: string;
      project?: string;
      status?: string;
      excludeAgentCreated: boolean;
    }
  | { type: "schedule"; cron: string; timezone: string; description: string }
  | {
      type: "event";
      event:
        | "pr opened"
        | "pr updated"
        | "ci failed"
        | "deployment failed"
        | "deployment verified"
        | "alert"
        | "webhook"
        | "merge";
      branch?: string;
    }
  | { type: "chained"; workflowId: string; outcome: "succeeded" | "failed" }
  | { type: "manual"; parameters: Record<string, string> };
export type Budget = {
  perRun: number;
  perPeriod: number;
  spent: number;
  maxRuns: number;
  runs: number;
  period: "day" | "week" | "month";
};
export type RetryPolicy = { maxAttempts: number; delaySeconds: number };
export type Automation = {
  id: string;
  name: string;
  teamId: string;
  workflowId: string;
  agent: string;
  trigger: Trigger;
  policyId: string;
  repo: string;
  branch: string;
  status: "active" | "paused" | "failing";
  lastRun?: string;
  nextRun?: string;
  budget: Budget;
  concurrency: number;
  timeoutMinutes: number;
  retry: RetryPolicy;
  routing: Routing;
  notify: Approver[];
  lastFailure?: string;
};
export type AutomationRun = {
  id: string;
  automationId: string;
  workflowRunId?: string;
  title: string;
  status:
    | "scheduled"
    | "triggered"
    | "running"
    | "succeeded"
    | "failed"
    | "paused"
    | "skipped"
    | "over budget";
  at: string;
  durationSeconds: number;
  cost: number;
  attentionCount: number;
  reason?: string;
  parameters?: Record<string, string>;
};
export type NotificationPreferences = {
  memberId: string;
  types: AttentionItem["type"][];
  channels: ("in-app" | "email" | "Slack mock")[];
  quietStart: string;
  quietEnd: string;
  timezone: string;
};
export type ArtifactType =
  | "plan"
  | "decision"
  | "diff"
  | "test report"
  | "PR"
  | "deployment"
  | "summary"
  | "cost"
  | "string"
  | "number"
  | "boolean";
export type PortSchema = {
  id: string;
  name: string;
  type: ArtifactType;
  required: boolean;
};
export type Artifact = {
  id: string;
  type: ArtifactType;
  name: string;
  value: unknown;
  nodeId: string;
};
export type WorkflowVariable = {
  name: string;
  type: ArtifactType;
  defaultValue?: string;
  required: boolean;
};
type NodeBase = {
  id: string;
  name: string;
  position: { x: number; y: number };
  inputs: PortSchema[];
  outputs: PortSchema[];
  notes: string;
  lockedByPolicy?: string;
};
export type WorkflowNode = NodeBase &
  (
    | { type: "trigger"; config: { trigger: Trigger } }
    | {
        type: "agent";
        config: {
          role:
            | "planning"
            | "coding"
            | "testing"
            | "review"
            | "docs"
            | "triage"
            | "custom";
          agent: string;
          repo: string;
          branch: string;
          prompt: string;
          tools: string[];
          permissions: "read" | "branch-write";
          model: string;
          runtime: string;
          timeoutMinutes: number;
          retry: RetryPolicy;
          budget: number;
        };
      }
    | {
        type: "checkpoint";
        config: {
          subtype:
            "approve plan" | "decision" | "review" | "approve deploy" | "input";
          approvers: Approver[];
          requiredCount: number;
          slaHours: number;
          onTimeout: "escalate" | "reject" | "cancel";
        };
      }
    | {
        type: "condition";
        config: {
          expression: string;
          branches: string[];
          defaultBranch: string;
        };
      }
    | { type: "fork"; config: { joinId: string } }
    | {
        type: "join";
        config: {
          forkId: string;
          rule: "all" | "any" | "quorum";
          count: number;
        };
      }
    | { type: "loop"; config: { maxAttempts: number; exitOutcome: string } }
    | {
        type: "action";
        config: {
          action:
            | "open PR"
            | "update PR"
            | "comment"
            | "merge"
            | "deploy"
            | "create task"
            | "update task"
            | "notify"
            | "webhook"
            | "set variable";
          target: string;
          template: string;
          production: boolean;
        };
      }
    | {
        type: "wait";
        config: {
          kind: "duration" | "event" | "run";
          seconds: number;
          event?: string;
          runId?: string;
        };
      }
    | {
        type: "subworkflow";
        config: { workflowId: string; version: number | "latest" };
      }
    | {
        type: "end";
        config: { outcome: "done" | "failed" | "canceled" | "handed off" };
      }
  );
export type WorkflowEdge = {
  id: string;
  source: string;
  target: string;
  outcome: string;
  condition?: string;
  artifacts: string[];
  sourcePort?: string;
  targetPort?: string;
};
export type WorkflowDefinition = {
  schemaVersion: 1;
  id: string;
  name: string;
  description: string;
  teamId: string;
  policyId: string;
  status: "draft" | "published" | "archived";
  workType: "standard" | "security" | "production";
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  variables: WorkflowVariable[];
  budget: number;
  editedAt: string;
};
export type WorkflowVersion = {
  id: string;
  workflowId: string;
  version: number;
  definition: WorkflowDefinition;
  changelog: string;
  publishedBy: string;
  publishedAt: string;
};
export type NodeRunState =
  | "pending"
  | "queued"
  | "running"
  | "waiting on human"
  | "succeeded"
  | "failed"
  | "skipped"
  | "canceled"
  | "paused"
  | "resumable"
  | "over budget";
export type NodeRun = {
  options?: DecisionOption[];
  selectedOptionId?: string;
  humanInput?: string;
  events?: {
    at: string;
    title: string;
    detail: string;
    status: NodeRunState;
    actorId: string;
    actorKind: "human" | "agent";
  }[];
  nodeId: string;
  status: NodeRunState;
  durationSeconds: number;
  cost: number;
  attempt: number;
  maxAttempts: number;
  logs: string[];
  toolCalls: { tool: string; summary: string; at: string }[];
  artifacts: Artifact[];
  approvals: Approval[];
  ownerId?: string;
};
export type WorkflowRun = {
  definitionSnapshot?: WorkflowDefinition;
  id: string;
  workflowId: string;
  version: number;
  teamId: string;
  taskId?: string;
  status: NodeRunState;
  origin: Origin;
  test: boolean;
  context: Record<string, unknown>;
  nodes: NodeRun[];
  takenEdges: string[];
  startedAt: string;
  budget: number;
};
export type ValidationIssue = {
  id: string;
  severity: "error" | "warning";
  code: string;
  message: string;
  nodeId?: string;
  edgeId?: string;
};
export type OperatorAction = {
  runId: string;
  nodeId?: string;
  action:
    | "pause"
    | "resume"
    | "retry"
    | "retry from here"
    | "skip"
    | "cancel"
    | "reassign"
    | "approve"
    | "reject";
  actorId: string;
  comment?: string;
  ownerId?: string;
};
export type WorkflowEvent = { sequence: number; runId: string; at: string } & (
  | { type: "node updated"; node: NodeRun }
  | { type: "edge traversed"; edgeId: string }
  | { type: "context updated"; artifacts: Artifact[] }
  | { type: "run updated"; status: NodeRunState }
  | { type: "attention created"; item: AttentionItem }
);
export type TaskRecord = {
  id: string;
  title: string;
  teamId: string;
  assigneeId?: string;
  status: NodeRunState;
  origin: Origin;
  automationOwner: Approver[];
  attentionId?: string;
  runId?: string;
  artifacts: { kind: "PR" | "plan" | "diff"; title: string; content: string }[];
};
export type TriggerCandidate = { id: string; title: string; teamId: string } & (
  | {
      kind: "issue";
      event: "created" | "labeled" | "assigned" | "status";
      issueType: string;
      labels: string[];
      priority: string;
      project: string;
      status: string;
      agentCreated: boolean;
      assignee?: { kind: "human" | "agent"; id: string };
    }
  | {
      kind: "event";
      event: Extract<Trigger, { type: "event" }>["event"];
      branch: string;
    }
  | { kind: "schedule"; at: string; timezone: string }
  | { kind: "chained"; workflowId: string; outcome: "succeeded" | "failed" }
  | { kind: "manual"; parameters: Record<string, string> }
);
export type RunOwnership = { teamId: string; ownerId: string; origin: Origin };
export type WorkflowPresence = {
  workflowId: string;
  memberIds: string[];
  editingMemberIds: string[];
  revision: number;
};

export type SimulationState = {
  node: string;
  active: string[];
  completed: string[];
  path: string[];
  cost: number;
  seconds: number;
  counts: Record<string, number>;
  notice?: string;
};
