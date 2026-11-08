import type {
  Activity,
  AttentionItem,
  Automation,
  AutomationRun,
  Member,
  NotificationPreferences,
  Policy,
  Team,
} from "@/types/workspace";
export const members: Member[] = [
  {
    id: "maya",
    name: "Maya Chen",
    role: "Admin",
    approverRoles: ["Release approver"],
    teamIds: ["platform", "product"],
  },
  {
    id: "alex",
    name: "Alex Rivera",
    role: "Member",
    approverRoles: [],
    teamIds: ["platform"],
  },
  {
    id: "sam",
    name: "Sam Okafor",
    role: "Member",
    approverRoles: ["Security approver"],
    teamIds: ["security", "platform"],
  },
  {
    id: "jules",
    name: "Jules Martin",
    role: "Member",
    approverRoles: ["Release approver"],
    teamIds: ["product", "platform"],
  },
  {
    id: "lee",
    name: "Lee Park",
    role: "Viewer",
    approverRoles: [],
    teamIds: ["product"],
  },
  {
    id: "noor",
    name: "Noor Ahmed",
    role: "Member",
    approverRoles: ["Security approver"],
    teamIds: ["security"],
  },
];
export const policies: Policy[] = [
  {
    id: "standard",
    name: "Plan and review",
    planApproval: true,
    reviewRequired: true,
    requiredCount: 1,
    requiredRoles: [],
    allowBulk: false,
    productionApproval: true,
  },
  {
    id: "patch",
    name: "Low-risk patches",
    planApproval: false,
    reviewRequired: false,
    requiredCount: 1,
    requiredRoles: [],
    allowBulk: true,
    productionApproval: true,
  },
  {
    id: "security",
    name: "Full security approval",
    planApproval: true,
    reviewRequired: true,
    requiredCount: 2,
    requiredRoles: ["Security approver"],
    allowBulk: false,
    productionApproval: true,
  },
  {
    id: "release",
    name: "Production release",
    planApproval: true,
    reviewRequired: true,
    requiredCount: 2,
    requiredRoles: ["Release approver"],
    allowBulk: false,
    productionApproval: true,
  },
];
export const teams: Team[] = [
  {
    id: "platform",
    name: "Platform",
    policyId: "standard",
    repos: ["demo/hello-forgejo"],
    agents: ["Planning agent", "Coding agent", "Testing agent"],
    notifyOnFailure: true,
  },
  {
    id: "product",
    name: "Product",
    policyId: "standard",
    repos: ["demo/hello-forgejo"],
    agents: ["Docs agent", "Triage agent"],
    notifyOnFailure: true,
  },
  {
    id: "security",
    name: "Security",
    policyId: "security",
    repos: ["demo/hello-forgejo"],
    agents: ["Security agent"],
    notifyOnFailure: true,
  },
];
const names = [
  "Auto-triage new bugs",
  "Nightly dependency updates",
  "Fix failing CI on main",
  "Weekly flaky test report",
  "Security fix pipeline",
  "Docs maintenance",
  "Deployment recovery",
  "Package refresh",
];
export const automations: Automation[] = names.map((name, i) => ({
  id: `auto-${i + 1}`,
  name,
  teamId: i === 4 ? "security" : i === 5 ? "product" : "platform",
  workflowId: [
    "bug",
    "dependencies",
    "ci",
    "report",
    "security",
    "docs",
    "ci",
    "dependencies",
  ][i]!,
  agent:
    i === 0
      ? "Planning agent"
      : i === 3
        ? "Testing agent"
        : i === 4
          ? "Security agent"
          : i === 5
            ? "Docs agent"
            : "Coding agent",
  trigger:
    i === 0
      ? {
          type: "issue",
          event: "created",
          issueType: "Bug",
          excludeAgentCreated: true,
        }
      : i === 4
        ? {
            type: "issue",
            event: "labeled",
            label: "security",
            excludeAgentCreated: true,
          }
        : i === 2 || i === 6
          ? {
              type: "event",
              event: i === 2 ? "ci failed" : "deployment failed",
              branch: "main",
            }
          : {
              type: "schedule",
              cron: i === 3 ? "0 9 * * 1" : "0 2 * * *",
              timezone: "Europe/Berlin",
              description: i === 3 ? "Mondays at 09:00" : "Nightly at 02:00",
            },
  policyId:
    i === 4 ? "security" : i === 1 || i === 3 || i === 7 ? "patch" : "standard",
  repo: "demo/hello-forgejo",
  branch: "main",
  status: i === 5 ? "paused" : i === 6 ? "failing" : "active",
  lastRun: "2026-11-08T01:00:00Z",
  nextRun:
    i === 1 || i === 7
      ? "2026-11-09T01:00:00Z"
      : i === 3
        ? "2026-11-09T08:00:00Z"
        : undefined,
  budget: {
    perRun: 5,
    perPeriod: 30,
    spent: i === 7 ? 30 : 4 + i,
    maxRuns: 50,
    runs: 7 + i,
    period: "week",
  },
  concurrency: 2,
  timeoutMinutes: 30,
  retry: { maxAttempts: 3, delaySeconds: 60 },
  routing: {
    eligible: [{ kind: "team", id: i === 4 ? "security" : "platform" }],
    slaHours: 24,
  },
  notify: [{ kind: "person", id: "maya" }],
  lastFailure: i === 6 ? "Deployment verification timed out" : undefined,
}));
export const automationRuns: AutomationRun[] = automations.flatMap((a, i) =>
  Array.from({ length: 3 }, (_, j) => ({
    id: `AR-${i}-${j}`,
    automationId: a.id,
    title: a.name,
    status: i === 7 ? "skipped" : i === 6 ? "failed" : "succeeded",
    at: `2026-11-0${8 - j}T01:00:00Z`,
    durationSeconds: i === 7 ? 0 : 120 + j * 50,
    cost: i === 7 ? 0 : 0.4 + j * 0.2,
    attentionCount: i === 7 || i === 3 ? 0 : i === 4 ? 2 : 1,
    reason: i === 7 ? "Weekly cost budget reached" : undefined,
  })),
);
const base: AttentionItem[] = [
  {
    id: "ATT-1",
    title: "Approve fallback implementation plan",
    teamId: "platform",
    type: "plan",
    routing: {
      ownerId: "maya",
      eligible: [{ kind: "team", id: "platform" }],
      slaHours: 24,
    },
    policyId: "standard",
    approvals: [],
    createdAt: "2026-11-05T09:00:00Z",
    origin: {
      kind: "automation",
      automationId: "auto-1",
      workflowId: "bug",
      runId: "WR-1",
      nodeId: "approve",
      summary: "Auto-triage new bugs",
    },
    status: "waiting",
    risk: "low",
    evidence:
      "Plan: add a default greeting when locale lookup fails. Tests cover missing locale and an empty name. No production deployment is proposed.",
    viewers: ["alex", "maya"],
    step: { name: "Plan approval", index: 3, total: 12 },
  },
  {
    id: "ATT-2",
    title: "Review token validation security fix",
    teamId: "security",
    type: "review",
    routing: {
      eligible: [
        { kind: "team", id: "security" },
        { kind: "role", id: "Security approver" },
      ],
      slaHours: 12,
    },
    policyId: "security",
    approvals: [],
    createdAt: "2026-11-06T10:00:00Z",
    origin: {
      kind: "automation",
      automationId: "auto-5",
      workflowId: "security",
      summary: "Security fix pipeline",
    },
    status: "waiting",
    risk: "high",
    evidence:
      "Evidence: constant-time token comparison; regression test for malformed tokens; security review required before merge.",
    viewers: ["sam", "noor"],
  },
  {
    id: "ATT-3",
    decisionOptions: [
      {
        id: "retry",
        label: "Retry network failures twice",
        description: "Keep integration coverage and retry transient failures.",
      },
      {
        id: "quarantine",
        label: "Quarantine and follow up",
        description: "Isolate the flaky test and create a remediation task.",
      },
    ],
    title: "Choose retry strategy for CI",
    teamId: "platform",
    type: "decision",
    routing: { eligible: [{ kind: "team", id: "platform" }], slaHours: 24 },
    policyId: "standard",
    approvals: [],
    createdAt: "2026-11-08T12:00:00Z",
    origin: {
      kind: "event",
      automationId: "auto-3",
      workflowId: "ci",
      summary: "CI failure on main",
    },
    status: "waiting",
    risk: "low",
    evidence:
      "Option A: retry transient network failures twice. Option B: quarantine the flaky integration test and open a follow-up.",
    viewers: ["alex"],
  },
];
export const attention: AttentionItem[] = [
  ...base,
  ...Array.from({ length: 8 }, (_, i): AttentionItem => ({
    id: `DEP-${i + 1}`,
    title: `Patch dependency ${["vite", "react", "typescript", "lucide", "shiki", "tailwind", "router", "query"][i]}`,
    teamId: "platform",
    type: "review",
    routing: { eligible: [{ kind: "team", id: "platform" }], slaHours: 48 },
    policyId: "patch",
    approvals: [],
    createdAt: "2026-11-08T02:00:00Z",
    origin: {
      kind: "schedule",
      automationId: "auto-2",
      workflowId: "dependencies",
      summary: "Nightly dependency updates",
    },
    status: "waiting",
    risk: "low",
    evidence:
      "Patch-only update. Lockfile diff reviewed by testing agent; build and test fixtures passed. Local sample evidence.",
    viewers: [],
  })),
];
export const activities: Activity[] = [
  {
    id: "activity-1",
    actorId: "Planning agent",
    actorKind: "agent",
    targetId: "ATT-1",
    body: "Prepared the implementation plan. @maya please review the fallback behavior.",
    at: "2026-11-05T09:00:00Z",
  },
];
export const notifications: NotificationPreferences[] = members.map((m) => ({
  memberId: m.id,
  types: ["plan", "decision", "review", "deploy"],
  channels: ["in-app"],
  quietStart: "22:00",
  quietEnd: "08:00",
  timezone: "Europe/Berlin",
}));
export const tasks: import("@/types/workspace").TaskRecord[] = attention.map(
  (item, i) => ({
    id: `TASK-${i + 1}`,
    title: item.title,
    teamId: item.teamId,
    assigneeId: item.routing.ownerId,
    status: "waiting on human",
    origin: item.origin,
    automationOwner: item.routing.eligible,
    attentionId: item.id,
    runId: i === 0 ? "WR-1" : undefined,
    artifacts: [
      {
        kind: i >= 3 ? "PR" : "plan",
        title: i >= 3 ? `Dependency pull request #${101 + i}` : "Agent plan",
        content: item.evidence,
      },
      {
        kind: "diff",
        title: "Proposed change (sample)",
        content:
          i >= 3
            ? '- "version": "1.2.3"\n+ "version": "1.2.4"'
            : '- return greeting[name];\n+ return greeting[name] ?? "Hello, friend";',
      },
    ],
  }),
);
export const triggerCandidates: import("@/types/workspace").TriggerCandidate[] =
  [
    {
      id: "ISS-1",
      title: "Greeting fallback fails for empty locale",
      teamId: "platform",
      kind: "issue",
      event: "created",
      issueType: "Bug",
      labels: ["bug"],
      priority: "high",
      project: "hello-forgejo",
      status: "Todo",
      agentCreated: false,
    },
    {
      id: "ISS-2",
      title: "Rotate expired service token",
      teamId: "security",
      kind: "issue",
      event: "labeled",
      issueType: "Security fix",
      labels: ["security"],
      priority: "urgent",
      project: "hello-forgejo",
      status: "Todo",
      agentCreated: false,
    },
    {
      id: "ISS-3",
      title: "Agent-generated bug follow-up",
      teamId: "platform",
      kind: "issue",
      event: "created",
      issueType: "Bug",
      labels: ["bug"],
      priority: "normal",
      project: "hello-forgejo",
      status: "Todo",
      agentCreated: true,
    },
    {
      id: "EV-1",
      title: "CI failed on main: integration test",
      teamId: "platform",
      kind: "event",
      event: "ci failed",
      branch: "main",
    },
    {
      id: "EV-2",
      title: "Deploy failed health check",
      teamId: "platform",
      kind: "event",
      event: "deployment failed",
      branch: "main",
    },
    {
      id: "SC-1",
      title: "Next nightly slot",
      teamId: "platform",
      kind: "schedule",
      at: "2026-11-09T01:00:00Z",
      timezone: "Europe/Berlin",
    },
    {
      id: "CH-1",
      title: "Coding run completed",
      teamId: "platform",
      kind: "chained",
      workflowId: "bug",
      outcome: "succeeded",
    },
    {
      id: "MAN-1",
      title: "On-demand sample",
      teamId: "platform",
      kind: "manual",
      parameters: { "issue.title": "Greeting fallback" },
    },
  ];
