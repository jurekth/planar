// Existing planning examples; no planning API exists. Render only in opt-in mock mode.
export type Stage = "Explore" | "Queued" | "Building" | "Review" | "Done";
export type Artifact = {
  type: "issue" | "pull" | "file" | "commits";
  label: string;
  number?: number;
  file?: string;
  branch?: string;
};
export type WorkItem = {
  id: string;
  title: string;
  summary: string;
  stage: Stage;
  category: string;
  owner: string;
  initials: string;
  effort: string;
  milestone: string;
  artifacts: Artifact[];
  note: string;
  acceptance: string[];
};

export const stages: { name: Stage; caption: string }[] = [
  { name: "Explore", caption: "Make sense of it" },
  { name: "Queued", caption: "Ready when we are" },
  { name: "Building", caption: "In the code" },
  { name: "Review", caption: "Waiting for eyes" },
  { name: "Done", caption: "Out in the world" },
];

export const items: WorkItem[] = [
  {
    id: "HF-05",
    title: "Shape the first-run journey",
    summary:
      "Help a new contributor find the right starting point without a tour.",
    stage: "Explore",
    category: "Experience",
    owner: "Maya",
    initials: "MA",
    effort: "Small",
    milestone: "Starter experience",
    artifacts: [{ type: "file", label: "README.md", file: "README.md" }],
    note: "The README is the entry point. This work item starts with its current content and asks what a first-time visitor still needs.",
    acceptance: [
      "The first action is obvious to a new contributor",
      "The guide points to a real next step",
    ],
  },
  {
    id: "HF-02",
    title: "Make greetings speak French",
    summary: "Extend the tiny greeting helper with one more language.",
    stage: "Queued",
    category: "Feature",
    owner: "Noah",
    initials: "NO",
    effort: "Medium",
    milestone: "Language expansion",
    artifacts: [
      { type: "issue", label: "Issue #2", number: 2 },
      { type: "file", label: "greeting.ts", file: "src/lib/greeting.ts" },
    ],
    note: "The issue carries the discussion. The source link takes a contributor straight to the helper they will change.",
    acceptance: [
      "French appears alongside the existing languages",
      "The greeting has a readable fallback",
    ],
  },
  {
    id: "HF-01",
    title: "A friendly fallback for empty names",
    summary: "Make the greeting feel intentional when no name is supplied.",
    stage: "Building",
    category: "Bug fix",
    owner: "Ari",
    initials: "AR",
    effort: "Small",
    milestone: "Starter experience",
    artifacts: [
      { type: "issue", label: "Issue #1", number: 1 },
      { type: "file", label: "greeting.ts", file: "src/lib/greeting.ts" },
    ],
    note: "A work item can stay in planning while its issue remains the place for implementation notes and discussion.",
    acceptance: [
      "An empty name produces a friendly greeting",
      "Existing names still render as before",
    ],
  },
  {
    id: "HF-04",
    title: "Give the preview a welcome banner",
    summary: "A small visual cue that makes the sample page feel alive.",
    stage: "Review",
    category: "Interface",
    owner: "Maya",
    initials: "MA",
    effort: "Small",
    milestone: "Interface polish",
    artifacts: [
      { type: "pull", label: "Pull request #4", number: 4 },
      {
        type: "file",
        label: "feature/welcome-banner",
        file: "web/banner.ts",
        branch: "feature/welcome-banner",
      },
    ],
    note: "Review is a planning stage with a real code handoff: the pull request shows the proposed change and its diff.",
    acceptance: [
      "The banner reads clearly in the preview",
      "The proposed change passes review",
    ],
  },
  {
    id: "HF-03",
    title: "A clearer getting-started guide",
    summary:
      "Put branches, commits, and pull requests into one short walkthrough.",
    stage: "Done",
    category: "Documentation",
    owner: "Noah",
    initials: "NO",
    effort: "Small",
    milestone: "Starter experience",
    artifacts: [
      { type: "issue", label: "Issue #3", number: 3 },
      {
        type: "file",
        label: "getting-started.md",
        file: "docs/getting-started.md",
      },
      { type: "commits", label: "Commit history" },
    ],
    note: "The finished item keeps a trail back to the conversation, the document, and the repository history.",
    acceptance: [
      "The guide covers branches, commits, and pull requests",
      "A reader can follow the linked example",
    ],
  },
];

export const projects = [{ id: "sample", name: "Sample project", items }];
