import type { PipelineStatus } from "@/components/status-icon";
export type RunStep = {
  time: string;
  title: string;
  detail: string;
  status: PipelineStatus;
};
export type Run = {
  id: string;
  title: string;
  agent: string;
  status: PipelineStatus;
  branch: string;
  duration: string;
  steps: RunStep[];
  logs: string[];
};
export type Deployment = {
  id: string;
  title: string;
  environment: string;
  status: PipelineStatus;
  commit: string;
  checks: { name: string; status: PipelineStatus; detail: string }[];
};
export const runs: Run[] = [
  {
    id: "RUN-18",
    title: "Implement greeting fallback",
    agent: "Build agent",
    status: "running",
    branch: "fix/greeting-fallback",
    duration: "2m 14s",
    steps: [
      {
        time: "09:41:00",
        title: "Task received",
        detail: "Read the brief and acceptance checks",
        status: "done",
      },
      {
        time: "09:41:12",
        title: "Inspect repository",
        detail: "Read greeting.ts and its call sites",
        status: "done",
      },
      {
        time: "09:41:36",
        title: "Implement fallback",
        detail: "Update the helper and run verification",
        status: "running",
      },
    ],
    logs: [
      "09:41:00  Session started",
      "09:41:12  read_file  src/lib/greeting.ts",
      "09:41:25  read_file  src/index.ts",
      "09:41:36  Applying greeting fallback…",
    ],
  },
  {
    id: "RUN-17",
    title: "Review welcome banner",
    agent: "Review agent",
    status: "review",
    branch: "feature/welcome-banner",
    duration: "4m 08s",
    steps: [
      {
        time: "09:30:00",
        title: "Review started",
        detail: "Inspect proposed changes",
        status: "done",
      },
      {
        time: "09:31:20",
        title: "Checks completed",
        detail: "All acceptance checks passed",
        status: "verified",
      },
      {
        time: "09:34:08",
        title: "Human approval requested",
        detail: "Awaiting a reviewer",
        status: "review",
      },
    ],
    logs: [
      "09:30:00  Review started",
      "09:30:14  read_diff  web/banner.ts",
      "09:31:20  Verification passed",
      "09:34:08  Waiting for human review",
    ],
  },
  {
    id: "RUN-16",
    title: "Add language support",
    agent: "Build agent",
    status: "queued",
    branch: "feature/french-greetings",
    duration: "—",
    steps: [
      {
        time: "09:40:00",
        title: "Queued",
        detail: "Waiting for an available runtime",
        status: "queued",
      },
    ],
    logs: [],
  },
  {
    id: "RUN-15",
    title: "Verify sample report",
    agent: "Verification agent",
    status: "failed",
    branch: "fix/report-output",
    duration: "1m 12s",
    steps: [
      {
        time: "09:20:00",
        title: "Verification started",
        detail: "Run acceptance checks",
        status: "done",
      },
      {
        time: "09:21:12",
        title: "Check failed",
        detail: "Expected output did not match the fixture",
        status: "failed",
      },
    ],
    logs: [
      "09:20:00  Running verification",
      "09:21:12  FAIL  report output differs from expected",
    ],
  },
  {
    id: "RUN-14",
    title: "Update contributor guide",
    agent: "Documentation agent",
    status: "verified",
    branch: "docs/contributor-guide",
    duration: "3m 42s",
    steps: [
      {
        time: "09:10:00",
        title: "Task completed",
        detail: "Documentation updated",
        status: "done",
      },
      {
        time: "09:13:42",
        title: "Verified",
        detail: "Links and acceptance checks passed",
        status: "verified",
      },
    ],
    logs: [
      "09:10:00  Updating contributor guide",
      "09:13:42  All checks passed",
    ],
  },
];
export const deployments: Deployment[] = [
  {
    id: "DEP-9",
    title: "Welcome banner preview",
    environment: "Preview",
    status: "verified",
    commit: "sample-9",
    checks: [
      { name: "Build", status: "verified", detail: "Completed in 12s" },
      {
        name: "Acceptance checks",
        status: "verified",
        detail: "3 checks passed",
      },
      { name: "Human review", status: "review", detail: "Awaiting approval" },
    ],
  },
  {
    id: "DEP-8",
    title: "Report verification",
    environment: "Verification",
    status: "failed",
    commit: "sample-8",
    checks: [
      { name: "Build", status: "verified", detail: "Completed in 9s" },
      {
        name: "Output comparison",
        status: "failed",
        detail: "Expected output did not match",
      },
    ],
  },
];
export const ownership: Record<
  string,
  import("@/types/workspace").RunOwnership
> = Object.fromEntries(
  [...runs, ...deployments].map((r, i) => [
    r.id,
    {
      teamId: "platform",
      ownerId: i === 2 ? "alex" : "maya",
      origin:
        i === 1
          ? {
              kind: "schedule",
              automationId: "auto-2",
              workflowId: "dependencies",
              summary: "Nightly dependency updates",
            }
          : { kind: "human", summary: "Manual delivery run" },
    },
  ]),
);
