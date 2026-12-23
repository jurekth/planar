# Workflow ideas

Design decisions from the workflow interview. These describe the intended model, implemented in stages by [docs/execution-plan.md](docs/execution-plan.md); they are not a claim that any stage is already implemented. Existing workspace authorization, tenant isolation, policy enforcement, and revision-integrity requirements remain in force.

## Structured inputs and results

A workflow declares its required inputs and an explicit, typed result object. Inputs and outputs support structured objects, collections, and first-class workspace references, including issues, projects, repositories, and code changes (PRs).

Cardinality belongs to the schema. A workflow may accept or return one issue, a collection of issues, several PRs across repositories, or a nested structure containing these values. There is no special one-issue or one-PR limit per agent or workflow. Operational budgets and execution limits are separate from the shape of the data.

Every successful completion must supply values matching the workflow's declared result schema. Status, errors, logs, usage, and intermediate step results remain run metadata and history.

Illustrative result contract:

```ts
type WorkflowResult = {
  issues: IssueReference[];
  codeChanges: CodeChangeReference[];
  review: {
    approved: boolean;
    findings: Finding[];
  };
};
```

The names above illustrate domain types; this is not a finalized API schema.

## Data passed between agents

Each workflow step defines the typed output it expects from its agent. An agent definition does not impose one fixed output schema on every use of that agent.

A receiving agent gets its own instructions and only the explicitly connected typed outputs from preceding steps. Conversation history is not inherited automatically. Additional context or a handoff summary can be passed deliberately as a declared input.

Execution connections determine when steps run. Data connections bind values; they do not schedule their producers or grant permission to modify the resources they reference. Tool capabilities and workspace authorization are configured separately from data bindings.

Agent outputs become available downstream only after the producing step succeeds and its result passes schema validation. Missing required fields or invalid types cause bounded correction attempts. If correction is exhausted, the step follows its failure route. Invalid or partial results do not appear as successful outputs, and a failed attempt cannot silently reuse an earlier attempt's result.

## Versioned workspace references

Issue and project inputs reference the version supplied to the workflow. Downstream agents see that supplied version rather than implicitly following the latest state.

Code changes are a first-class PR input/output type. A code-change reference identifies the repository and PR and pins the exact base and head revisions. Collections may contain PRs from different repositories in the same workspace.

Shared-state changes produce new versioned references. Existing references stay pinned. Downstream steps consume a newer version through explicit connections to the action that produced it.

References must resolve within the authorized workspace. Supplying an object or connecting a data wire never bypasses ownership checks or current permissions.

## Agent responsibilities and shared effects

Agents can reason, inspect permitted context, use granted tools, edit isolated code candidates, and return typed results and proposals.

For shared issue and project changes, agents return proposals and explicit Action nodes commit them. The same separation applies to the proposed code-delivery flow: an agent prepares a candidate revision, and an Action opens or updates its PR. Merge and publication are separate actions.

An Action validates its proposal, authorization, expected versions, and applicable policies before applying a change. It returns the committed result, including new versioned resource references where relevant. Conflicts and failures remain explicit.

Approvals bind to exact proposals and candidate revisions. A changed candidate cannot inherit approval of an earlier version. Mutation retries need idempotency and durable effect records so output correction or orchestration retries do not duplicate committed changes.

## Automatic workflows and approval

The workflow determines how far automation proceeds and where approval is required. Approval is not an inherent property of an agent. The same agent may participate in an automatic workflow and in one with human checkpoints.

A workflow can automatically prepare a fix, update a PR, and merge when its configuration and workspace policies permit. Another workflow can place a Human checkpoint before updating the PR, merging, publishing, or another selected action. There is no universal rule that CI repair must stop at a PR or must merge automatically.

Workspace policies establish mandatory requirements that workflows cannot bypass. A workflow may impose additional checkpoints.

For example, a CI-failure trigger may start a repair agent, verify its isolated candidate, and then follow the workflow's configured actions and approval checkpoints. Finishing that workflow does not implicitly change an issue's status; any such change is an explicit action.

## Creating multiple issues

An agent can propose several issues in one typed result:

```ts
type IssueProposals = {
  issues: IssueCreateProposal[];
};
```

A Create issues Action validates and applies those proposals and returns:

```ts
type CreatedIssues = {
  issues: IssueReference[];
};
```

A fully automatic workflow can apply the proposals when it reaches that action. An approval-based workflow can place a Human checkpoint before creation. Downstream steps receive the resulting collection through explicit bindings.

## Questions still to decide

- Both collection patterns are supported: an agent may receive a whole list, or For each runs its body per item with bounded concurrency and typed result collection. A coordinator can generate hundreds of work items for workers; an integration agent consumes the ordered results.
- Batch mutation semantics: atomic application versus explicit per-item results, partial failure, and retry.
- How proposal schemas and Action inputs are presented and connected in the editor.
- How nested field selection, optional values, and schema changes affect bindings.
- The concrete reference and snapshot contracts, including how authorized agents request newer context explicitly.
- How correction attempts are configured and kept separate from retries of committed effects.

Execution is staged per [docs/execution-plan.md](docs/execution-plan.md), which records proposed answers to some of these questions. Bounded correction attempts are deferred: for now an invalid agent result fails the attempt. Until a capability is implemented, its commands report explicit unavailability rather than manufacture runs, outputs, or external effects.
