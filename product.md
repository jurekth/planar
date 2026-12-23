# Ayumi

Ayumi is a workspace for issues, agents, and user-defined automation. Tags supply the vocabulary, triggers start workflows, and workflows perform the work. There is no built-in triage process or mandatory sequence of planning, implementation, review, and merge.

This document defines the product to implement across the frontend, backend APIs, shared contracts, and database. Replace the existing fixed task lifecycle without preserving old interfaces or application data. Configuration, issues, tags, policies, and workflow drafts/versions use persisted backend APIs. Workflow execution (Temporal orchestration and agents) is implemented in stages per [docs/execution-plan.md](docs/execution-plan.md); a capability not yet implemented returns an explicit unavailable result. See [architecture.md](architecture.md) for the execution boundary.

## Workspace and issues

Everything belongs directly to a workspace. Workspace membership is the tenant and authorization boundary. Repositories, agents, issues, workflows, triggers, policies, and optional projects are workspace resources. Projects organize related issues and shared context; they never own repositories, constrain agent context, or introduce another access boundary. An issue can start without a project or repository and work across resources and projects.

Issues hold intent, discussion, tag assignments, assignee, optional delegate agent, optional project associations, and related workflow runs. There are four fixed issue statuses: **Backlog, Active, Done, Canceled**. Status describes progress, not a stage in a pipeline. It is independent of run state: a workflow finishing does not implicitly mark an issue Done. A workflow action can set status, as can an authorized human.

## Tags are the vocabulary

Type, priority, risk, area, triage markers, and stage markers are tags rather than special fields. A tag may belong to a group, such as `type:bug` or `risk:high`. An exclusive group permits at most one assigned value per issue; replacing that value is one atomic change. Tags and groups have editable names, descriptions, ordering, and optional color dots.

Humans, triggers, and agents can change tags. Every change records its source, actor, time, and related trigger/run/agent when applicable. Humans can always override an automated assignment; the UI must expose provenance and never silently discard the override. A human override does not bypass server-enforced policy or erase its audit history.

Default groups are type (bug, feature, chore, docs), priority (urgent, high, medium, low), and risk (low, medium, high). Priority uses Linear-style priority icons, selected through group/value presentation metadata rather than hardcoded tag names or a separate priority property. All groups and values are editable and deletable. Lists, filters, grouping, Display options, and issue properties use the same generic tag model.

## Triggers start workflows

A trigger reads as **When [event] and [filter], run [workflow]**. Events include issue created, tag added or removed, status changed, schedule, repository push, PR opened or updated, CI passed or failed, run finished or failed, and manual invocation with parameters. Filters use tags and supported fields. Events without an issue must identify a target issue or use an explicitly configured create-issue action; they must not invent an issue association.

Triggers have active, paused, or failing status, a last-run link, and explicit limits. The sentence-style builder exposes event, filter, and workflow inline. Concurrency, budget, timeout, bounded retry, owner, and notification options live under Advanced. Dry-run shows matching events and intended effects without dispatching agents or side effects.

Triage is an editable workflow invoked by an issue-created trigger. It is not a privileged issue state or built-in category. Manual work also starts a workflow; there is no separate direct-build lifecycle.

## Workflows define the work

A workflow is a small graph with one entry and explicit outcome edges. Supported node types are:

- **Start:** the single entry step, declaring typed run parameters.
- **Agent step:** instructions, agent, admitted resources, named inputs bound to earlier step outputs, and typed outputs.
- **Human checkpoint:** decision, plan approval, review, or input, with an applicable policy reference.
- **Condition:** branches over tags, supported fields, or validated run outputs.
- **Action:** add/remove tags, set status, assign/delegate, comment, open/update a PR, merge, notify, or call a webhook.
- **Wait:** a duration or correlated event, with a deadline and timeout outcome.
- **Parallel:** an enclosure that starts 2–16 branches concurrently. Its paired Join is the right completion boundary, created with the block; users do not manually pair a free-standing join.
- **Join:** waits for every branch of its paired Parallel step, then follows success or failure. Require **all** succeeds when every branch arrives through a successful outcome; require **any** succeeds when at least one does. Both wait for all branches.
- **For each:** an enclosure that runs its body for a list of work items, sequentially or with bounded concurrency. Execution enters on the left and the body finishes at the completion boundary on the right. That boundary collects named fields into an ordered results list and continues after all items finish. There is no wire back to the entry. Item and concurrency limits are separate.
- **Repeat:** an enclosure that runs its body sequentially up to a finite limit. Its completion boundary can stop when a boolean body output is true; an unmet condition at the limit takes the failure route. The body can explicitly read previous iteration results. Without a stopping condition, Repeat runs the configured number of iterations.
- **End:** an explicit terminal outcome.

Edges describe next, parallel branch, success, failure, approved, changes requested, rejected, timeout, or a condition branch. Parallel branches stay separate until their paired Join; they cannot end the run or return to their Parallel step. Each Join belongs to exactly one Parallel step. There is no sub-workflow node or special chained-run mechanism. Every cycle needs an explicit finite bound. Validation rejects unbounded loops, ambiguous routing, invalid references, malformed parallel regions, and paths that cannot terminate.

Step inputs reference a producer step ID and a declared output name. Start parameters, agent outputs, and Action inputs are typed: primitives, objects, collections, and versioned workspace references (see [workflow-ideas.md](workflow-ideas.md)). Agents bind these values to unique local input names; output conditions compare a referenced value with a literal of the same type. A producer must succeed before its consumer on every execution path. Failure routes do not expose agent outputs, and a failed retry cannot reuse an earlier success. Sibling parallel branches cannot read each other’s outputs. An **all** Join’s success route can expose branch outputs when every successful arrival guarantees its producer succeeded; an **any** Join cannot promise a particular branch succeeded. Unbound inputs remain visible in drafts and block publication. The floating inspector edits these bindings, and the graph shows data connections separately from outcome routes. The execution runtime delivers values and runs branches concurrently according to these rules.

The editor is a first-class, full-canvas graph with a dotted background. There is no outline view. Zoom, reset to 100%, Fit, and step creation float at the top left. A hideable inspector floats at the top right: selecting a node shows its properties; with no node selected it shows workflow settings. Clicking a connection selects it, and Backspace or Delete removes that connection without affecting the other wires on a shared pin. Execution pins and data pins are separate, following the Blueprint interaction model: execution uses chevrons and solid routes, while data uses circular pins and dashed routes. Every non-Start step has a left execution input; data inputs are separate named pins. Dragging an output pin starts a new connection and leaves existing wires in place. Data outputs and Parallel branch outputs may fan out; ordinary execution outcomes keep one route. Dragging a connected input detaches all its incoming wires together; dropping on a compatible input reconnects them, releasing elsewhere removes them, and Escape cancels the edit. There are no per-wire handles. Right-clicking the canvas, a node, a connection, or a pin exposes actions for that target. Automatic and manual layouts use the same curved routes. Data wires never schedule execution. For each, Repeat, and Parallel draw persistent enclosures around their bodies and completion boundaries. Moving the enclosure header moves its steps together. Completion collects fields or configures join behavior; the outgoing route continues outside the enclosure. Boundaries cannot be deleted separately, and removing a block removes its body. Keep nodes minimal and edit their details in the floating inspector. Validation appears as a quiet header status with a problems popover. Publishing includes a changelog; versions support history, diff, and restore into a new draft. Simulation and dry-run share one side panel. Tag and variable pickers provide autocomplete. Policy-required checkpoints are locked with the reason visible.

New workflows can start blank or from **Parallel agent work**: a coordinator divides the brief into work items, workers complete them with bounded concurrency, and an integration agent combines the ordered results. The pattern is fully editable. Agents can own investigation, planning, implementation, verification, and correction within a step; separate steps mark deliberate handoffs, independent reviews, checkpoints, or shared effects.

Runs pin the published workflow version they start with. Publishing a new version does not alter existing runs. Tags compose workflows: one workflow adds a tag and a trigger reacts to it. Settings includes a **Tag flow** list showing what adds/removes each tag and what reacts to it, including warnings for possible feedback loops. Runtime loop protection also applies across trigger-created runs.

## Attention and review

Run and job states are fixed: **pending, running, waiting on human, failed, succeeded, skipped, canceled**. Checkpoint kinds are fixed because each needs a distinct interaction screen. Attention groups pending checkpoints into Needs decision, Plan approval, Review, and Input, followed by Failed/blocked. Rows identify the workflow and step. An implementation waiting for correction is not mislabeled as waiting for the human who already supplied it.

Issue detail shows its active workflow runs. One run uses a quiet strip of its actual steps with the current step emphasized; several runs use a short list with current steps. Each run has a quiet origin line identifying its trigger or manual origin. View graph opens that run's pinned definition. The properties sidebar shows status, assignee, delegate agent, optional project associations, then tag groups as plain label-value rows and a generic Tags picker. Activity records tag provenance, checkpoint decisions, and execution outcomes.

Review names the exact result and immutable repository revisions. Changes to the reviewed intent or candidate invalidate stale approval. Approval, integration, issue completion, and publication are distinct facts; workflows may connect them through explicit actions. Publishing remains explicit and subject to server authorization and revision checks.

## Policies and guardrails

Checkpoint policies match tags and require checkpoint kinds and/or approvers: for example, `risk:high` requires plan approval and `area:security` requires the Security approver. Matching requirements accumulate; a workflow cannot choose a weaker policy to escape them. Required checkpoints are visibly locked in the editor and enforced by the server even when omitted from a submitted definition.

Branch protection, required approvals, budgets, and the kill switch are authoritative server guardrails. Tag edits, workflow edits, retries, and manual invocation cannot disable them. Removing a risk tag cannot erase a requirement already attached to an admitted run. Policy administration requires explicit permission and an audit record. Missing approvers block the checkpoint rather than approving it automatically.

## Navigation and visual language

Navigation follows the Linear shape: Attention, My issues, Issues, Projects, Agents, then Automation containing CI/CD, Triggers, Workflows, and Runs. Runs shows workspace-wide history with status and text filters and opens individual run details. Settings stays at the bottom, with Tags, Triggers, Workflows, Checkpoint policies, Agents, Members and roles, Repositories, Notifications, and Tag flow. My issues uses human assignment; agent delegation remains a separate relationship.

Linear is the UI reference for the application shell and controls. The workflow graph uses the explicitly requested Unreal Engine Blueprint model for execution/data pins and wiring. Reuse existing shell, tokens, and components. Use dense rows, progressive disclosure, monochrome surfaces, and status color confined to small icons. Tags use quiet text or small dots, never colored chip fills; show a few in rows and disclose the rest on hover, focus, or activation. Keep copy short and functional. Keyboard shortcuts include L for tags, S for status, and A for assignment, with visible hints and no interception while typing.

## Editable defaults

New workspaces receive editable templates, not a hardcoded lifecycle:

- **Triage:** dedupe and classify with an agent; branch for low confidence or a possible duplicate into input/decision checkpoints; resolve the branch, add `triaged`, remove `needs-triage`, and end. Trigger: issue created.
- **Plan, implement, review:** planning agent, policy-driven plan approval, coding agent, CI action, bounded correction loop, review checkpoint, protected merge action, end. Trigger: `ready` tag added. CI uses a provider-backed action, not another node type. An alternative trigger using `triaged` plus feature/bug tags is editable but is not enabled alongside the ready trigger by default.
- **Repair failing CI:** coding agent on an isolated branch, verification, review, and end. Trigger: CI failed on a PR or the default branch. Never execute edits directly on a protected branch.
- **Policies:** high risk requires plan approval; security area requires the Security approver.

Seed `needs-triage`, `triaged`, `ready`, and `plan-approved` tags plus an area group containing security so all template references resolve. The templates may add `needs-triage` as their first action. Security approver membership requires explicit workspace configuration; an unresolved Security approver is visibly blocked.

Reset to defaults shows the definitions it will replace and requires confirmation. It restores template configuration without deleting issues, history, user-created automation, or unrelated tags. Referenced deletions are rejected with dependencies listed; users can detach or replace those references deliberately. Reset cannot bypass policy administration permissions or change a pinned run.
